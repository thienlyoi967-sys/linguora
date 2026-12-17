create table placement_questions (id serial primary key, level text not null, prompt text not null, options jsonb not null, answer int not null);
create table placement_results (user_id uuid primary key references auth.users on delete cascade, level text not null, created_at timestamptz default now());
alter table placement_questions enable row level security;
alter table placement_results enable row level security;
create policy own_placement on placement_results for select using (auth.uid() = user_id);
insert into placement_questions (level, prompt, options, answer) values
('A1','She ___ a doctor.','["is","are","am"]',1),('A1','I have two ___.','["cat","cats","cates"]',2),('A1','___ is your name?','["Who","Where","What"]',3),
('A2','We ___ to Hue last year.','["go","went","going"]',2),('A2','This bag is ___ than that one.','["cheaper","cheap","cheapest"]',1),('A2','There isn''t ___ milk.','["some","many","any"]',3),
('B1','I have lived here ___ 2020.','["for","since","from"]',2),('B1','If it rains, we ___ at home.','["will stay","stayed","would stay"]',1),('B1','The bridge ___ in 1990.','["built","has build","was built"]',3),
('B2','If I had known, I ___ you.','["would call","would have called","will call"]',2),('B2','She suggested ___ early.','["leaving","to leave","leave"]',1),('B2','By next June, I ___ my degree.','["finish","have finished","will have finished"]',3),
('C1','Hardly ___ arrived when the phone rang.','["I had","had I","I have"]',2),('C1','It is essential that he ___ present.','["be","will be","being"]',1),('C1','___ the weather, the match went ahead.','["Although","Even","Despite"]',3),
('C2','Were it not for your help, I ___.','["would have failed already yesterday","would fail","will fail"]',2),('C2','His argument does not hold ___.','["water","air","ground up"]',1),('C2','So subtle ___ that few noticed it.','["the change was","did the change","was the change"]',3);

create function get_placement() returns table(id int, prompt text, options jsonb) language sql stable security definer set search_path = public as $$
  select q.id, q.prompt, q.options from placement_questions q order by q.level, q.id $$;
create function submit_placement(answers jsonb) returns text language plpgsql security definer set search_path = public as $$
declare lv text; result text := 'A1'; n int;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập'; end if;
  foreach lv in array array['A1','A2','B1','B2','C1','C2'] loop
    result := lv;
    select count(*) into n from placement_questions q where q.level = lv and (answers->>q.id::text)::int = q.answer;
    exit when n < 2;
  end loop;
  insert into placement_results values (auth.uid(), result) on conflict (user_id) do update set level = excluded.level, created_at = now();
  return result;
end $$;
-- Bài ở cấp thấp hơn kết quả kiểm tra được mở sẵn
create or replace function unlocked(l int) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from lessons where id = l and published) and not exists(
    select 1 from lessons p, lessons c where c.id = l and p.published and p.position < c.position
    and p.level >= coalesce((select level from placement_results where user_id = auth.uid()), 'A1')
    and not exists(select 1 from learning_progress g where g.user_id = auth.uid() and g.lesson_id = p.id)) $$;
