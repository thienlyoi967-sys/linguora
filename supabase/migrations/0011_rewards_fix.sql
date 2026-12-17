alter table daily_missions add metric text, add target int not null default 1 check (target > 0), add active boolean not null default true;
update daily_missions set metric = case code when 'week' then 'xp' else code end;
update daily_missions set target = case code when 'words' then 10 when 'week' then 60 else 1 end;
alter table daily_missions alter metric set not null, add check (metric in ('words','grammar','ai','test','listen','xp'));
insert into daily_missions (code, title, reward, metric, target) values ('listen','Luyện nghe 10 phút',60,'listen',600);
alter table membership_plans add active boolean not null default true;
alter table placement_results add answered int not null default 0;

create table word_pending (user_id uuid primary key references auth.users on delete cascade, word text, meaning text, asked_at timestamptz);
create table word_checks (user_id uuid references auth.users on delete cascade, word text, day date, primary key (user_id, word, day));
create table listen_log (user_id uuid references auth.users on delete cascade, day date, seconds int not null default 0, last_at timestamptz not null, primary key (user_id, day));
alter table word_pending enable row level security;
alter table word_checks enable row level security;
alter table listen_log enable row level security;

-- Server ra câu hỏi và chấm; phải mất ít nhất 2 giây mới được tính
create function word_question() returns jsonb language plpgsql security definer set search_path = public as $$
declare w text; m text; opts jsonb;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập'; end if;
  select e->>0, e->>1 into w, m from lessons l, jsonb_array_elements(l.words) e
    where l.published and not exists(select 1 from word_checks c where c.user_id = auth.uid() and c.day = vn_day(now()) and c.word = e->>0) order by random() limit 1;
  if w is null then raise exception 'Hôm nay không còn từ mới để kiểm tra'; end if;
  select jsonb_agg(x order by random()) into opts from (select m as x union all
    (select v from (select distinct e->>1 v from lessons l, jsonb_array_elements(l.words) e where l.published and e->>1 <> m) a order by random() limit 3)) b;
  insert into word_pending values (auth.uid(), w, m, now()) on conflict (user_id) do update set word = w, meaning = m, asked_at = now();
  return jsonb_build_object('word', w, 'options', opts);
end $$;
create function word_answer(choice text) returns boolean language plpgsql security definer set search_path = public as $$
declare p word_pending;
begin
  delete from word_pending where user_id = auth.uid() returning * into p;
  if p.word is null or p.meaning <> choice then return false; end if;
  if now() - p.asked_at >= interval '2 seconds' then insert into word_checks values (auth.uid(), p.word, vn_day(now())) on conflict do nothing; end if;
  return true;
end $$;
-- Mỗi câu nghe đã trả lời cộng khoảng thời gian thật (3-60 giây), tối đa 30 giây
create function listen_ping() returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into listen_log values (auth.uid(), vn_day(now()), 0, now()) on conflict (user_id, day) do update set
    seconds = listen_log.seconds + case when now() - listen_log.last_at between interval '3 seconds' and interval '60 seconds'
      then least(extract(epoch from now() - listen_log.last_at)::int, 30) else 0 end,
    last_at = case when now() - listen_log.last_at >= interval '3 seconds' then now() else listen_log.last_at end;
end $$;

create or replace function submit_placement(answers jsonb) returns text language plpgsql security definer set search_path = public as $$
declare lv text; result text := 'A1'; n int; a int;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập'; end if;
  foreach lv in array array['A1','A2','B1','B2','C1','C2'] loop
    result := lv;
    select count(*) into n from placement_questions q where q.level = lv and (answers->>q.id::text)::int = q.answer;
    exit when n < 2;
  end loop;
  select count(*) into a from placement_questions q where answers ? q.id::text;
  insert into placement_results (user_id, level, answered) values (auth.uid(), result, a)
    on conflict (user_id) do update set level = excluded.level, answered = excluded.answered, created_at = now();
  return result;
end $$;

create function mission_value(k text, since date) returns int language sql stable security definer set search_path = public as $$
  select (case k
    when 'words' then (select count(distinct word) from word_checks where user_id = auth.uid() and day >= since)
    when 'grammar' then (select count(*) from xp_transactions where user_id = auth.uid() and vn_day(created_at) >= since)
    when 'xp' then (select coalesce(sum(amount), 0) from xp_transactions where user_id = auth.uid() and vn_day(created_at) >= since)
    when 'ai' then (select coalesce(sum(ok), 0) from ai_usage where user_id = auth.uid() and day >= since)
    when 'listen' then (select coalesce(sum(seconds), 0) from listen_log where user_id = auth.uid() and day >= since)
    when 'test' then (select count(*) from placement_results where user_id = auth.uid() and vn_day(created_at) >= since and answered >= (select count(*) from placement_questions))
  end)::int $$;
create function period_start(weekly boolean) returns date language sql stable as $$
  select case when weekly then date_trunc('week', vn_day(now())::timestamp)::date else vn_day(now()) end $$;
create function mission_status() returns table(code text, progress int) language sql stable security definer set search_path = public as $$
  select m.code, mission_value(m.metric, period_start(m.weekly)) from daily_missions m where m.active $$;

create or replace function claim_mission(c text) returns int language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); m daily_missions; got int;
begin
  if u is null then raise exception 'Cần đăng nhập'; end if;
  insert into user_wallets (user_id) values (u) on conflict do nothing;
  perform 1 from user_wallets where user_id = u and not locked for update;
  if not found then raise exception 'Ví đang bị khóa'; end if;
  select * into m from daily_missions where code = c and active;
  if not found then raise exception 'Không có nhiệm vụ'; end if;
  if mission_value(m.metric, period_start(m.weekly)) < m.target then raise exception 'Bạn chưa hoàn thành nhiệm vụ này'; end if;
  if not m.weekly then
    select coalesce(sum(x.reward), 0) into got from mission_completions x join daily_missions y using (code) where x.user_id = u and x.period = vn_day(now()) and not y.weekly;
    if got + m.reward > (select daily_cap from reward_config) then raise exception 'Đã đạt giới hạn điểm hôm nay'; end if;
  end if;
  insert into mission_completions values (u, c, period_start(m.weekly), m.reward) on conflict do nothing;
  if not found then raise exception 'Bạn đã nhận thưởng này rồi'; end if;
  update user_wallets set balance = balance + m.reward where user_id = u;
  insert into point_transactions (user_id, amount, reason) values (u, m.reward, m.title);
  return m.reward;
end $$;

-- Gói đã ngừng bán không mua mới được
create function block_inactive() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not (select active from membership_plans where code = new.plan) then raise exception 'Gói đã ngừng bán'; end if;
  return new;
end $$;
create trigger no_inactive before insert on reward_redemptions for each row execute function block_inactive();

-- line: nhiệm vụ "mã|tên|loại|mục tiêu|LP|ngày hoặc tuần"; gói "MÃ|bậc|giá|ngày|lượt AI"
create function admin_add(kind text, line text) returns void language plpgsql security definer set search_path = public as $$
declare f text[] := regexp_split_to_array(trim(line), '\s*\|\s*');
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Không có quyền'; end if;
  if kind = 'mission' and array_length(f, 1) = 6 then
    insert into daily_missions (code, title, metric, target, reward, weekly) values (f[1], f[2], f[3], f[4]::int, f[5]::int, f[6] = 'tuần')
    on conflict (code) do update set title = f[2], metric = f[3], target = f[4]::int, reward = f[5]::int, weekly = f[6] = 'tuần', active = true;
  elsif kind = 'plan' and array_length(f, 1) = 5 then
    insert into membership_plans (code, tier, price, days, ai_limit) values (f[1], f[2]::int, f[3]::int, f[4]::int, f[5]::int)
    on conflict (code) do update set tier = f[2]::int, price = f[3]::int, days = f[4]::int, ai_limit = f[5]::int, active = true;
  else raise exception 'Sai định dạng'; end if;
  insert into audit_logs (actor, action) values (auth.uid(), 'add:' || line);
end $$;
create function admin_remove(kind text, c text) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Không có quyền'; end if;
  -- ngừng dùng thay vì xóa hẳn để giữ lịch sử giao dịch
  if kind = 'mission' then update daily_missions set active = false where code = c;
  else update membership_plans set active = false where code = c; end if;
  insert into audit_logs (actor, action) values (auth.uid(), 'remove:' || kind || ':' || c);
end $$;
create function admin_members() returns table(email text, plan text, ends_at timestamptz, balance int, locked boolean) language plpgsql stable security definer set search_path = public as $$
begin
  if my_role() not in ('admin','super_admin') then raise exception 'Không có quyền'; end if;
  return query select a.email::text, case when m.ends_at > now() then m.plan else 'FREE' end, m.ends_at, w.balance, w.locked
    from user_wallets w join auth.users a on a.id = w.user_id left join user_memberships m on m.user_id = w.user_id order by w.balance desc limit 100;
end $$;
