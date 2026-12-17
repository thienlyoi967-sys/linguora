create table user_roles (user_id uuid primary key references auth.users on delete cascade, role text not null check (role in ('student','editor','admin','super_admin')));
create table audit_logs (id bigserial primary key, actor uuid, action text not null, lesson_id int, created_at timestamptz default now());
alter table user_roles enable row level security;
alter table audit_logs enable row level security;
alter table lessons add published boolean not null default false;
update lessons set published = true;
create function my_role() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from user_roles where user_id = auth.uid()), 'student') $$;
drop policy read_lessons on lessons;
create policy read_lessons on lessons for select to authenticated using (published or my_role() <> 'student');
create or replace function unlocked(l int) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from lessons where id = l and published) and not exists(
    select 1 from lessons p, lessons c where c.id = l and p.published and p.position < c.position
    and not exists(select 1 from learning_progress g where g.user_id = auth.uid() and g.lesson_id = p.id)) $$;

create function admin_get_questions(l int) returns table(prompt text, options jsonb, answer int) language plpgsql stable security definer set search_path = public as $$
begin
  if my_role() = 'student' then raise exception 'Không có quyền'; end if;
  return query select q.prompt, q.options, q.answer from questions q where q.lesson_id = l order by q.id;
end $$;
create function admin_save_lesson(p jsonb) returns int language plpgsql security definer set search_path = public as $$
declare l int := (p->>'id')::int; q jsonb;
begin
  if my_role() = 'student' then raise exception 'Không có quyền'; end if;
  if coalesce(trim(p->>'title'), '') = '' then raise exception 'Thiếu tiêu đề'; end if;
  if (p->>'published')::boolean and jsonb_array_length(p->'questions') = 0 then raise exception 'Cần ít nhất 1 câu hỏi để xuất bản'; end if;
  if l is null then select coalesce(max(id), 0) + 1 into l from lessons; end if;
  insert into lessons (id, level, position, title, grammar, words, published)
  values (l, p->>'level', (p->>'position')::int, p->>'title', p->>'grammar', p->'words', (p->>'published')::boolean)
  on conflict (id) do update set level = excluded.level, position = excluded.position, title = excluded.title,
    grammar = excluded.grammar, words = excluded.words, published = excluded.published;
  delete from questions where lesson_id = l;
  for q in select * from jsonb_array_elements(p->'questions') loop
    if (q->>'answer')::int not between 1 and jsonb_array_length(q->'options') then raise exception 'Đáp án không hợp lệ'; end if;
    insert into questions (lesson_id, prompt, options, answer) values (l, q->>'prompt', q->'options', (q->>'answer')::int);
  end loop;
  insert into audit_logs (actor, action, lesson_id) values (auth.uid(), 'save', l);
  return l;
end $$;
create function admin_delete_lesson(l int) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Chỉ Admin được xóa'; end if;
  if exists(select 1 from xp_transactions where lesson_id = l) then raise exception 'Bài đã có người học. Hãy chuyển về nháp.'; end if;
  delete from lessons where id = l;
  insert into audit_logs (actor, action, lesson_id) values (auth.uid(), 'delete', l);
end $$;
