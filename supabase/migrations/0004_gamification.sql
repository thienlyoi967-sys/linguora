create table study_days (user_id uuid references auth.users on delete cascade, day date, primary key (user_id, day));
alter table study_days enable row level security;
alter table profiles add show_rank boolean not null default false;
create function vn_day(t timestamptz) returns date language sql stable as $$ select (t at time zone 'Asia/Ho_Chi_Minh')::date $$;
insert into study_days select user_id, vn_day(completed_at) from learning_progress on conflict do nothing;

create or replace function submit_quiz(l int, answers int[]) returns int language plpgsql security definer set search_path = public as $$
declare total int; good int; pct int;
begin
  if auth.uid() is null or not unlocked(l) then raise exception 'Bài học đang khóa'; end if;
  select count(*), count(*) filter (where q.answer = answers[q.n]) into total, good
    from (select answer, row_number() over (order by id) n from questions where lesson_id = l) q;
  if total = 0 then raise exception 'Bài chưa có câu hỏi'; end if;
  pct := good * 100 / total;
  if pct >= 80 then
    insert into learning_progress values (auth.uid(), l, pct) on conflict do nothing;
    insert into xp_transactions (user_id, lesson_id, amount) values (auth.uid(), l, 20) on conflict do nothing;
    insert into study_days values (auth.uid(), vn_day(now())) on conflict do nothing;
  end if;
  return pct;
end $$;

create function my_stats() returns jsonb language sql stable security definer set search_path = public as $$
  with g as (select day, day + (row_number() over (order by day desc))::int k from study_days where user_id = auth.uid()),
  s as (select count(*) n from g group by k having max(day) >= vn_day(now()) - 1)
  select jsonb_build_object(
    'streak', coalesce((select n from s), 0),
    'studied', exists(select 1 from study_days where user_id = auth.uid() and day = vn_day(now())),
    'new_lesson', exists(select 1 from xp_transactions where user_id = auth.uid() and vn_day(created_at) = vn_day(now())),
    'show_rank', coalesce((select show_rank from profiles where id = auth.uid()), false)) $$;
create function weekly_rank() returns table(name text, xp bigint) language sql stable security definer set search_path = public as $$
  select p.username::text, sum(x.amount) from xp_transactions x join profiles p on p.id = x.user_id
  where p.show_rank and p.username is not null and auth.uid() is not null
    and vn_day(x.created_at) >= date_trunc('week', vn_day(now())::timestamp)::date
  group by p.id, p.username order by 2 desc limit 10 $$;
create function set_show_rank(v boolean) returns void language sql security definer set search_path = public as $$
  update profiles set show_rank = v where id = auth.uid() $$;
