create table lessons (id int primary key, level text not null check (level in ('A1','A2','B1','B2','C1','C2')),
  position int not null unique, title text not null, grammar text not null, words jsonb not null default '[]');
create table questions (id serial primary key, lesson_id int not null references lessons on delete cascade,
  prompt text not null, options jsonb not null, answer int not null);
create table learning_progress (user_id uuid references auth.users on delete cascade, lesson_id int references lessons on delete cascade,
  score int not null, completed_at timestamptz default now(), primary key (user_id, lesson_id));
create table xp_transactions (id bigserial primary key, user_id uuid not null references auth.users on delete cascade,
  lesson_id int not null references lessons, amount int not null check (amount > 0), created_at timestamptz default now(), unique (user_id, lesson_id));
alter table lessons enable row level security;
alter table questions enable row level security; -- không có policy: client không đọc được đáp án
alter table learning_progress enable row level security;
alter table xp_transactions enable row level security;
create policy read_lessons on lessons for select to authenticated using (true);
create policy own_progress on learning_progress for select using (auth.uid() = user_id);
create policy own_xp on xp_transactions for select using (auth.uid() = user_id);

create function unlocked(l int) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from lessons where id = l) and not exists(
    select 1 from lessons p, lessons c where c.id = l and p.position < c.position
    and not exists(select 1 from learning_progress g where g.user_id = auth.uid() and g.lesson_id = p.id)) $$;
create function get_quiz(l int) returns table(id int, prompt text, options jsonb) language sql stable security definer set search_path = public as $$
  select q.id, q.prompt, q.options from questions q where q.lesson_id = l and unlocked(l) order by q.id $$;
create function submit_quiz(l int, answers int[]) returns int language plpgsql security definer set search_path = public as $$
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
  end if;
  return pct;
end $$;
