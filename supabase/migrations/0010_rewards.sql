create table user_wallets (user_id uuid primary key references auth.users on delete cascade, balance int not null default 0 check (balance >= 0), locked boolean not null default false);
create table point_transactions (id bigserial primary key, user_id uuid not null references auth.users on delete cascade, amount int not null, reason text not null, created_at timestamptz default now());
create table daily_missions (code text primary key, title text not null, reward int not null check (reward >= 0), weekly boolean not null default false);
create table mission_completions (user_id uuid references auth.users on delete cascade, code text references daily_missions, period date, reward int not null, primary key (user_id, code, period));
create table membership_plans (code text primary key, tier int unique, price int not null check (price > 0), days int not null check (days > 0), ai_limit int not null check (ai_limit between 0 and 500));
create table user_memberships (user_id uuid primary key references auth.users on delete cascade, plan text references membership_plans, starts_at timestamptz not null, ends_at timestamptz not null);
create table reward_redemptions (user_id uuid references auth.users on delete cascade, request_id uuid, plan text, cost int, created_at timestamptz default now(), primary key (user_id, request_id));
create table membership_history (id bigserial primary key, user_id uuid references auth.users on delete cascade, plan text, cost int, starts_at timestamptz, ends_at timestamptz);
create table reward_config (id boolean primary key default true check (id), daily_cap int not null);
insert into reward_config values (true, 300);
insert into daily_missions values ('words','Ôn 10 từ mới',50,false),('grammar','Hoàn thành 1 bài ngữ pháp mới',80,false),('ai','Trò chuyện với AI Tutor',50,false),('test','Hoàn thành bài kiểm tra đầu vào',100,false),('week','Đạt 60 XP trong tuần',200,true);
insert into membership_plans values ('PLUS',1,2500,30,60),('PRO',2,5000,30,100),('VIP',3,9000,30,150);
do $$ declare t text; begin
  foreach t in array array['user_wallets','point_transactions','daily_missions','mission_completions','membership_plans','user_memberships','reward_redemptions','membership_history','reward_config'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  foreach t in array array['user_wallets','point_transactions','mission_completions','user_memberships','reward_redemptions','membership_history'] loop
    execute format('create policy own_read on %I for select using (auth.uid() = user_id)', t);
  end loop;
end $$;
create policy read_m on daily_missions for select to authenticated using (true);
create policy read_p on membership_plans for select to authenticated using (true);
create policy read_c on reward_config for select to authenticated using (true);

alter table reviews add first_seen date;
alter table reviews alter first_seen set default vn_day(now());
alter table ai_usage add ok int not null default 0;
create function ai_done(u uuid) returns void language sql security definer set search_path = public as $$
  update ai_usage set ok = ok + 1 where user_id = u and day = vn_day(now()) $$;
revoke execute on function ai_done(uuid) from public, anon, authenticated;
grant execute on function ai_done(uuid) to service_role;
create or replace function ai_take() returns boolean language plpgsql security definer set search_path = public as $$
declare n int; lim int;
begin
  if auth.uid() is null then return false; end if;
  select p.ai_limit into lim from user_memberships m join membership_plans p on p.code = m.plan where m.user_id = auth.uid() and m.ends_at > now();
  insert into ai_usage values (auth.uid(), vn_day(now())) on conflict (user_id, day) do update set used = ai_usage.used + 1 returning used into n;
  return n <= coalesce(lim, 30);
end $$;

create function claim_mission(c text) returns int language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); d date := vn_day(now()); w date := date_trunc('week', vn_day(now())::timestamp)::date; m daily_missions; ok boolean; got int;
begin
  if u is null then raise exception 'Cần đăng nhập'; end if;
  insert into user_wallets (user_id) values (u) on conflict do nothing;
  perform 1 from user_wallets where user_id = u and not locked for update;
  if not found then raise exception 'Ví đang bị khóa'; end if;
  select * into m from daily_missions where code = c;
  if not found then raise exception 'Không có nhiệm vụ'; end if;
  ok := case c
    when 'words' then (select count(*) >= 10 from reviews where user_id = u and first_seen = d)
    when 'grammar' then exists(select 1 from xp_transactions where user_id = u and vn_day(created_at) = d)
    when 'ai' then exists(select 1 from ai_usage where user_id = u and day = d and ai_usage.ok > 0)
    when 'test' then exists(select 1 from placement_results where user_id = u and vn_day(created_at) = d)
    when 'week' then (select coalesce(sum(amount), 0) >= 60 from xp_transactions where user_id = u and vn_day(created_at) >= w)
    else false end;
  if not ok then raise exception 'Bạn chưa hoàn thành nhiệm vụ này'; end if;
  if not m.weekly then
    select coalesce(sum(x.reward), 0) into got from mission_completions x join daily_missions y using (code) where x.user_id = u and x.period = d and not y.weekly;
    if got + m.reward > (select daily_cap from reward_config) then raise exception 'Đã đạt giới hạn điểm hôm nay'; end if;
  end if;
  insert into mission_completions values (u, c, case when m.weekly then w else d end, m.reward) on conflict do nothing;
  if not found then raise exception 'Bạn đã nhận thưởng này rồi'; end if;
  update user_wallets set balance = balance + m.reward where user_id = u;
  insert into point_transactions (user_id, amount, reason) values (u, m.reward, m.title);
  return m.reward;
end $$;

-- Gia hạn: khi còn tối đa 7 ngày, cộng nối tiếp. Nâng cấp: trừ giá trị thời gian còn lại, gói mới tính từ hôm nay. Không hạ cấp khi còn hạn.
create function quote_plan(p text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare n membership_plans; o membership_plans; m user_memberships; credit int := 0; s timestamptz := now();
begin
  select * into n from membership_plans where code = p;
  if not found then raise exception 'Không có gói này'; end if;
  select * into m from user_memberships where user_id = auth.uid() and ends_at > now();
  if found then
    select * into o from membership_plans where code = m.plan;
    if n.tier < o.tier then raise exception 'Gói hiện tại cao hơn, hãy đợi hết hạn'; end if;
    if n.tier = o.tier then
      if m.ends_at > now() + interval '7 days' then raise exception 'Chỉ gia hạn khi còn tối đa 7 ngày'; end if;
      s := m.ends_at;
    else credit := floor(extract(epoch from m.ends_at - now()) / (o.days * 86400) * o.price);
    end if;
  end if;
  return jsonb_build_object('cost', greatest(n.price - credit, 0), 'credit', credit, 'starts', s, 'ends', s + make_interval(days => n.days));
end $$;
create function redeem_plan(p text, rid uuid, expected int) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); q jsonb; c int;
begin
  perform 1 from user_wallets where user_id = u and not locked for update;
  if not found then raise exception 'Ví chưa có điểm hoặc đang bị khóa'; end if;
  if exists(select 1 from reward_redemptions where user_id = u and request_id = rid) then return; end if;
  q := quote_plan(p); c := (q->>'cost')::int;
  if c > expected + 5 then raise exception 'Giá đã thay đổi, hãy xác nhận lại'; end if;
  c := least(c, expected);
  update user_wallets set balance = balance - c where user_id = u and balance >= c;
  if not found then raise exception 'Không đủ LP'; end if;
  insert into reward_redemptions values (u, rid, p, c);
  insert into user_memberships values (u, p, (q->>'starts')::timestamptz, (q->>'ends')::timestamptz)
    on conflict (user_id) do update set plan = p, starts_at = case when user_memberships.plan = p and user_memberships.ends_at > now() then user_memberships.starts_at else excluded.starts_at end, ends_at = excluded.ends_at;
  insert into membership_history (user_id, plan, cost, starts_at, ends_at) values (u, p, c, (q->>'starts')::timestamptz, (q->>'ends')::timestamptz);
  insert into point_transactions (user_id, amount, reason) values (u, -c, 'Đổi gói ' || p);
end $$;

create function admin_reward(kind text, key text, v int) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Không có quyền'; end if;
  if kind = 'price' then update membership_plans set price = v where code = key;
  elsif kind = 'days' then update membership_plans set days = v where code = key;
  elsif kind = 'ai' then update membership_plans set ai_limit = v where code = key;
  elsif kind = 'reward' then update daily_missions set reward = v where code = key;
  elsif kind = 'cap' then update reward_config set daily_cap = v;
  elsif kind = 'lock' then update user_wallets set locked = (v = 1) where user_id = (select id from auth.users where email = key);
  end if;
  if not found then raise exception 'Không tìm thấy'; end if;
  insert into audit_logs (actor, action) values (auth.uid(), format('reward:%s:%s=%s', kind, key, v));
end $$;
create function admin_reward_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Không có quyền'; end if;
  return (select jsonb_build_object('issued', coalesce(sum(amount) filter (where amount > 0), 0), 'spent', coalesce(-sum(amount) filter (where amount < 0), 0),
    'members', (select count(*) from user_memberships where ends_at > now())) from point_transactions);
end $$;
