import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Side } from './Side'
import type { Target } from './Tutor'
type S = { streak: number; studied: boolean; new_lesson: boolean; show_rank: boolean }
type X = { amount: number; created_at: string; lessons: { title: string } | null }
export function Achievements({ email, go }: { email: string; go: (t: Target) => void }) {
  const [s, setS] = useState<S>()
  const [rank, setRank] = useState<{ name: string; xp: number }[]>([])
  const [log, setLog] = useState<X[]>([])
  const [error, setError] = useState(false)
  const load = useCallback(async () => {
    const sb = supabase; if (!sb) return
    const [a, b, c] = await Promise.all([sb.rpc('my_stats'), sb.rpc('weekly_rank'), sb.from('xp_transactions').select('amount,created_at,lessons(title)').order('created_at', { ascending: false })])
    setError(!!(a.error || b.error || c.error)); setS(a.data ?? undefined); setRank(b.data ?? []); setLog((c.data ?? []) as unknown as X[])
  }, [])
  useEffect(() => { void load() }, [load])
  async function share(v: boolean) {
    const r = await supabase!.rpc('set_show_rank', { v })
    if (r.error) setError(true); else await load()
  }
  const xp = log.reduce((n, x) => n + x.amount, 0), lv = Math.floor(xp / 200) + 1, streak = s?.streak ?? 0, done = log.length
  const badges: [string, string, boolean][] = [['Học giả', 'Đạt 1.000 XP', xp >= 1000], ['Chuỗi ngày vàng', '7 ngày liên tiếp', streak >= 7], ['Tốc độ học tập', 'Hoàn thành 10 bài', done >= 10], ['Thủ lĩnh tri thức', 'Đạt Lv.15', lv >= 15], ['Khám phá thế giới', 'Học đủ 5 bài', done >= 5]]
  const name = email.split('@')[0]
  return (<div className="dash ach">
    <Side current="rank" go={go} />
    <main>
      <header><div><h1>⭐ Thành tích & Bảng xếp hạng</h1><p>Học tập hết mình – Chinh phục mọi thử thách!</p></div><img src="/rank.jpg" alt="Cố gắng hôm nay, thành công ngày mai" /></header>
      {error && <p role="alert">Không tải được dữ liệu. <button onClick={load}>Thử lại</button></p>}
      <div className="achGrid">
        <section className="pane prof"><h3>👤 Hồ sơ của bạn</h3>
          <div className="me"><img src="/icon.png" alt="" /><div><b>{name}</b><p>Lv.{lv}</p><progress max={200} value={xp % 200} /><small>{xp % 200} / 200 XP</small></div></div>
          <div className="stat">{[['🏆', xp, 'Tổng điểm'], ['🔥', streak, 'Chuỗi ngày học'], ['⭐', badges.filter(b => b[2]).length, 'Huy hiệu'], ['📚', done, 'Bài hoàn thành']].map(([i, v, t]) => <p key={t}>{i} <b>{v}</b>{t}</p>)}</div></section>
        <section className="pane board"><h3>📊 Bảng xếp hạng tuần này</h3>
          {rank.length ? <ol>{rank.map((r, i) => <li key={r.name} className={i ? '' : 'first'}><i>{['👑', '🥈', '🥉'][i] ?? i + 1}</i><b>{r.name}</b><span>{r.xp} XP</span></li>)}</ol> : <p>Chưa có ai trên bảng tuần này. Bạn mở màn nhé!</p>}
          <label><input type="checkbox" disabled={!s} checked={!!s?.show_rank} onChange={e => share(e.target.checked)} /> Hiện tên đăng nhập của tôi trên bảng</label></section>
        <section className="pane badges"><h3>🎖️ Huy hiệu của bạn</h3><ul>{badges.map(([n, d, ok], i) => <li key={n} className={ok ? '' : 'off'}><img src={`/badge${i}.jpg`} alt="" /><b>{ok ? '' : '🔒 '}{n}</b><small>{d}</small></li>)}</ul></section>
        <section className="pane"><h3>🔥 Chuỗi ngày học</h3><p className="big"><b>{streak}</b> ngày liên tiếp</p><progress max={100} value={streak} /><p className="marks"><span>7 ngày</span><span>30 ngày</span><span>100 ngày</span></p>
          <p>{s?.studied ? '✅' : '⬜'} Đạt 1 quiz hôm nay</p><p>{s?.new_lesson ? '✅' : '⬜'} Hoàn thành 1 bài mới</p></section>
        <section className="pane"><h3>⭐ Thành tích gần đây</h3>{log.length ? log.slice(0, 4).map(x => <p className="row2" key={x.created_at}><span>Hoàn thành “{x.lessons?.title}”<small> · {new Date(x.created_at).toLocaleDateString('vi-VN')}</small></span><b>+{x.amount} XP</b></p>) : <p>Hoàn thành bài đầu tiên để có thành tích.</p>}</section>
      </div>
    </main>
  </div>)
}
