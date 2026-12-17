import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { WordCheck } from './WordCheck'
import { Side } from './Side'
import type { Target } from './Tutor'
type Plan = { code: string; price: number; days: number; ai_limit: number }
type Mission = { code: string; title: string; reward: number; weekly: boolean; metric: string; target: number }
type Data = { balance: number; missions: Mission[]; claimed: string[]; plans: Plan[]; mine?: { plan: string; ends_at: string }; log: { id: number; amount: number; reason: string; created_at: string }[]; admin?: { issued: number; spent: number; members: number }; progress: Record<string, number>; members: { email: string; plan: string; balance: number; locked: boolean }[] }
type Quote = { plan: string; id: string; cost: number; credit: number; ends: string }
const START: Record<string, Target> = { grammar: 'path', ai: 'ai', test: 'path', listen: 'skills', xp: 'path' }
const PERKS: Record<string, string[]> = { PLUS: ['Huy hiệu gói trên trang này', 'Chủ đề và khung hồ sơ (sắp có)', 'Học liệu, thống kê nâng cao (sắp có)'], PRO: ['Tất cả quyền lợi PLUS', 'Bài tập nâng cao, bộ đề (sắp có)', 'Phân tích kỹ năng (sắp có)'], VIP: ['Tất cả quyền lợi PRO', 'Kho học liệu VIP (sắp có)', 'Báo cáo chuyên sâu, chủ đề VIP (sắp có)'] }
const day = (s: string) => new Date(s).toLocaleDateString('vi-VN')
export function Rewards({ go }: { go: (t: Target) => void }) {
  const [d, setD] = useState<Data>()
  const [tab, setTab] = useState(0)
  const [note, setNote] = useState('')
  const [q, setQ] = useState<Quote>()
  const [busy, setBusy] = useState(false)
  const [words, setWords] = useState(false)
  const load = useCallback(async () => {
    const sb = supabase; if (!sb) return
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
    const monday = new Date(Date.parse(today) - ((new Date(today).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10)
    const [w, m, c, p, u, l, a] = await Promise.all([sb.from('user_wallets').select('balance').maybeSingle(), sb.from('daily_missions').select('*').eq('active', true).order('weekly'),
      sb.from('mission_completions').select('code,period').gte('period', monday), sb.from('membership_plans').select('*').eq('active', true).order('tier'),
      sb.from('user_memberships').select('plan,ends_at').gt('ends_at', new Date().toISOString()).maybeSingle(), sb.from('point_transactions').select('*').order('id', { ascending: false }).limit(20), sb.rpc('admin_reward_stats')])
    if (w.error || m.error || p.error) return setNote('Không tải được dữ liệu.')
    const [st, mem] = await Promise.all([sb.rpc('mission_status'), sb.rpc('admin_members')])
    const weekly = new Set(m.data.filter(x => x.weekly).map(x => x.code))
    setD({ balance: w.data?.balance ?? 0, missions: m.data, plans: p.data, mine: u.data ?? undefined, log: l.data ?? [], admin: a.data ?? undefined, members: mem.data ?? [], progress: Object.fromEntries(((st.data ?? []) as { code: string; progress: number }[]).map(x => [x.code, x.progress])),
      claimed: (c.data ?? []).filter(x => x.period === (weekly.has(x.code) ? monday : today)).map(x => x.code) })
  }, [])
  useEffect(() => { void load() }, [load])
  async function act(fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) {
    setBusy(true); const { error } = await fn(); setNote(error ? `❌ ${error.message}` : `✅ ${ok}`); if (!error) await load(); setBusy(false)
  }
  async function quote(plan: string) {
    const r = await supabase!.rpc('quote_plan', { p: plan })
    if (r.error) setNote(`❌ ${r.error.message}`); else { setNote(''); setQ({ plan, id: crypto.randomUUID(), ...r.data }) }
  }
  const set = (kind: string, key: string, v: string) => { if (/^\d+$/.test(v)) void act(() => supabase!.rpc('admin_reward', { kind, key, v: +v }), 'Đã lưu') }
  return (<div className="dash rw">
    <Side current="rewards" go={go} />
    <main>
      <header><div><h1>{tab ? '👑 Đổi điểm nâng cấp' : '⭐ Tích điểm & Nhiệm vụ'}</h1><p>{tab ? 'Dùng Lingo Points để mở gói cao cấp.' : 'Học càng nhiều, nhận càng nhiều điểm!'}</p></div><img src={tab ? '/vip.jpg' : '/earn.jpg'} alt="" /></header>
      <section className="pane wallet"><span>🪙 Số dư<b>{d ? d.balance.toLocaleString('vi-VN') : '–'} LP</b></span>
        <span>{d?.mine ? <>Gói {d.mine.plan}<b>còn {Math.ceil((Date.parse(d.mine.ends_at) - Date.now()) / 864e5)} ngày</b></> : <>Gói hiện tại<b>FREE</b></>}</span></section>
      <div className="chips">{['Nhiệm vụ', 'Đổi gói', 'Lịch sử'].map((n, i) => <button key={n} aria-pressed={tab === i} onClick={() => setTab(i)}>{n}</button>)}</div>
      {note && <p role="status">{note}</p>}
      {tab === 0 && <section className="pane"><h3>📅 Nhiệm vụ ngày và thử thách tuần</h3>
        {d?.missions.map(m => <div className="mission" key={m.code}><span>{m.weekly ? '🏆 ' : ''}{m.title}<small> · {m.metric === 'listen' ? `${Math.floor((d.progress[m.code] ?? 0) / 60)}/${Math.round(m.target / 60)} phút` : `${Math.min(d.progress[m.code] ?? 0, m.target)}/${m.target}`}</small><progress max={m.target} value={d.progress[m.code] ?? 0} /></span><b>+{m.reward} LP</b>
          {d.claimed.includes(m.code) ? <em>Đã nhận ✅</em> : <><button onClick={() => m.metric === 'words' ? setWords(true) : go(START[m.metric])}>Bắt đầu</button><button className="gold" disabled={busy} onClick={() => act(() => supabase!.rpc('claim_mission', { c: m.code }), 'Đã cộng điểm')}>Nhận</button></>}</div>)}
        </section>}
      {tab === 0 && words && <WordCheck onCorrect={() => void load()} />}
      {tab === 1 && <>
        {q && <section className="pane" role="dialog"><h3>Xác nhận đổi gói {q.plan}</h3><p>Trừ <b>{q.cost} LP</b>{q.credit > 0 && ` (đã giảm ${q.credit} LP cho thời gian còn lại)`}. Hết hạn ngày {day(q.ends)}.</p>
          <button className="gold" disabled={busy} onClick={async () => { await act(() => supabase!.rpc('redeem_plan', { p: q.plan, rid: q.id, expected: q.cost }), 'Đổi gói thành công!'); setQ(undefined) }}>Xác nhận</button><button onClick={() => setQ(undefined)}>Hủy</button></section>}
        <div className="plans">{d?.plans.map(p => <section className={`pane ${p.code}`} key={p.code}><h3>👑 LINGUORA {p.code}</h3><b className="price">{p.price.toLocaleString('vi-VN')} LP</b><p>Thời hạn {p.days} ngày</p>
          <ul><li>✅ {p.ai_limit} lượt AI/ngày</li>{PERKS[p.code]?.map(x => <li key={x}>• {x}</li>)}</ul><button className="gold" onClick={() => quote(p.code)}>Đổi ngay →</button></section>)}</div>
        <p>LP không quy đổi thành tiền. Hết hạn tự về FREE, không tự trừ điểm.</p></>}
      {tab === 2 && <section className="pane"><h3>🧾 20 giao dịch gần nhất</h3>{d?.log.length ? d.log.map(x => <div className="mission" key={x.id}><span>{x.reason} · {day(x.created_at)}</span><b>{x.amount > 0 ? '+' : ''}{x.amount} LP</b></div>) : <p>Chưa có giao dịch.</p>}</section>}
      {d?.admin && <details className="pane"><summary>🛠️ Cấu hình (Admin)</summary><p>Đã phát {d.admin.issued} LP · đã dùng {d.admin.spent} LP · {d.admin.members} thành viên. Sửa số rồi bấm ra ngoài ô để lưu.</p>
        {d.plans.map(p => <div className="mission" key={p.code}><span>{p.code}: giá, ngày, lượt AI</span>{([['price', p.price], ['days', p.days], ['ai', p.ai_limit]] as const).map(([k, v]) => <input key={k + v} aria-label={`${p.code} ${k}`} defaultValue={v} onBlur={e => +e.target.value !== v && set(k, p.code, e.target.value)} />)}</div>)}
        {d.missions.map(m => <div className="mission" key={m.code}><span>{m.title}</span><input key={m.reward} aria-label={m.title} defaultValue={m.reward} onBlur={e => +e.target.value !== m.reward && set('reward', m.code, e.target.value)} /></div>)}
        {(['mission', 'plan'] as const).map(kind => <form key={kind} onSubmit={e => { e.preventDefault(); const line = String(new FormData(e.currentTarget).get('line')); void act(() => supabase!.rpc('admin_add', { kind, line }), 'Đã lưu') }}>
          <label>{kind === 'mission' ? 'Thêm/sửa nhiệm vụ: mã|tên|loại(words,grammar,ai,test,listen,xp)|mục tiêu (nghe tính bằng giây)|LP|ngày hoặc tuần' : 'Thêm/sửa gói: MÃ|bậc|giá|số ngày|lượt AI'}<input name="line" required /></label><button>Lưu</button></form>)}
        {[...d.missions.map(m => ['mission', m.code]), ...d.plans.map(p => ['plan', p.code])].map(([kind, c]) => <div className="mission" key={kind + c}><span>{kind === 'mission' ? 'Nhiệm vụ' : 'Gói'} {c}</span><button disabled={busy} onClick={() => act(() => supabase!.rpc('admin_remove', { kind, c }), 'Đã gỡ')}>Gỡ</button></div>)}
        <h3>Thành viên (100 ví nhiều điểm nhất)</h3>{d.members.map(u => <div className="mission" key={u.email}><span>{u.email} · {u.plan} · {u.balance} LP</span><button disabled={busy} onClick={() => set('lock', u.email, u.locked ? '0' : '1')}>{u.locked ? 'Mở khóa' : 'Khóa ví'}</button></div>)}
        <label>Giới hạn LP mỗi ngày (nhập số mới)<input onBlur={e => set('cap', '', e.target.value)} /></label></details>}
    </main>
  </div>)
}
