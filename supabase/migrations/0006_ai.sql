create table ai_usage (user_id uuid references auth.users on delete cascade, day date, used int not null default 1, primary key (user_id, day));
alter table ai_usage enable row level security;
create function ai_take() returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  insert into ai_usage values (auth.uid(), vn_day(now())) on conflict (user_id, day) do update set used = ai_usage.used + 1 returning used into n;
  return n <= 30;
end $$;
