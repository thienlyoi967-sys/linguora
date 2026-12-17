create extension if not exists citext;
create table public.profiles (id uuid primary key references auth.users on delete cascade,
  username citext unique check (username::text ~ '^[a-zA-Z0-9_]{3,20}$'));
alter table public.profiles enable row level security;
create policy own_read on public.profiles for select using (auth.uid() = id);
create function public.new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into profiles values (new.id, new.raw_user_meta_data->>'username'); return new; end $$;
create trigger on_user_created after insert on auth.users for each row execute function public.new_user();
