create table reviews (user_id uuid references auth.users on delete cascade, word text, box int not null, due date not null, primary key (user_id, word));
alter table reviews enable row level security;
create policy own_reviews on reviews for select using (auth.uid() = user_id);
-- Leitner: nhớ thì lên hộp (1, 2, 4, 7, 15 ngày), quên thì về hộp 1 và ôn lại hôm nay
create function review_word(w text, known boolean) returns void language plpgsql security definer set search_path = public as $$
declare b int;
begin
  if auth.uid() is null or not exists(select 1 from lessons l, jsonb_array_elements(l.words) e where l.published and e->>0 = w)
    then raise exception 'Từ không hợp lệ'; end if;
  select box into b from reviews where user_id = auth.uid() and word = w and due <= vn_day(now());
  if not found and exists(select 1 from reviews where user_id = auth.uid() and word = w) then return; end if;
  b := case when known then least(coalesce(b, 0) + 1, 5) else 1 end;
  insert into reviews values (auth.uid(), w, b, vn_day(now()) + case when known then (array[1,2,4,7,15])[b] else 0 end)
  on conflict (user_id, word) do update set box = excluded.box, due = excluded.due;
end $$;
