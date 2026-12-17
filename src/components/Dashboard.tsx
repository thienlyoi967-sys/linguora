import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Achievements } from './Achievements'
import { Practice } from './Practice'
import { Tutor } from './Tutor'
import { Skills } from './Skills'
import { Placement } from './Placement'
import { Exercises } from './Exercises'
import { Home } from './Home'
import { Rewards } from './Rewards'
import { Admin } from './Admin'
import { Lesson, type L } from './Lesson'
export function Dashboard({ email }: { email: string }) {
  const [lessons, setLessons] = useState<L[]>()
  const [done, setDone] = useState<number[]>([])
  const [placed, setPlaced] = useState('A1')
  const [xp, setXp] = useState(0)
  const [open, setOpen] = useState<L>()
  const [tab, setTab] = useState<'path' | 'me' | 'admin' | 'rank' | 'practice' | 'ai' | 'skills' | 'ex' | 'home' | 'rewards'>('home')
  const [staff, setStaff] = useState(false)
  useEffect(() => { supabase!.rpc('my_role').then(r => setStaff(!!r.data && r.data !== 'student')) }, [])
  const [error, setError] = useState(false)
  const load = useCallback(async () => {
    const sb = supabase!
    const [l, p, x] = await Promise.all([sb.from('lessons').select('*').eq('published', true).order('position'), sb.from('learning_progress').select('lesson_id'), sb.from('xp_transactions').select('amount')])
    const pl = await sb.from('placement_results').select('level').maybeSingle()
    setPlaced(pl.data?.level ?? 'A1')
    setError(!!(l.error || p.error || x.error))
    setLessons(l.data ?? []); setDone((p.data ?? []).map(r => r.lesson_id)); setXp((x.data ?? []).reduce((s, r) => s + r.amount, 0))
  }, [])
  useEffect(() => { void load() }, [load])
  const nav = (t: typeof tab) => { setTab(t); setOpen(undefined); void load() }
  const next = lessons?.find(l => !done.includes(l.id) && l.level >= placed)
  if (tab === 'home') return <Home email={email} xp={xp} done={done.length} level={next?.level ?? placed} percent={lessons?.length ? Math.round(lessons.filter(l => done.includes(l.id)).length * 100 / lessons.length) : 0} go={nav} />
  if (tab === 'rank') return <Achievements email={email} go={nav} />
  if (tab === 'rewards') return <Rewards go={nav} />
  if (tab === 'ai') return <Tutor email={email} percent={lessons?.length ? Math.round(lessons.filter(l => done.includes(l.id)).length * 100 / lessons.length) : 0} go={nav} />
  return (<div className="app">
    <nav><img src="/icon.png" alt="LINGUORA" />
      <button onClick={() => nav('home')}>🏠 Trang chủ</button>
      <button aria-current={tab === 'path'} onClick={() => nav('path')}>🗺️ Lộ trình</button>
      <button aria-current={tab === 'practice'} onClick={() => nav('practice')}>🎮 Luyện tập</button>
      <button aria-current={tab === 'skills'} onClick={() => nav('skills')}>🎧 Nghe & Nói</button>
      <button aria-current={tab === 'ai'} onClick={() => nav('ai')}>🤖 Gia sư</button>
      <button aria-current={tab === 'ex'} onClick={() => nav('ex')}>✍️ Bài tập</button>
      <button aria-current={tab === 'rank'} onClick={() => nav('rank')}>🏆 Thành tích</button>
      <button aria-current={tab === 'me'} onClick={() => nav('me')}>👤 Hồ sơ</button>
      {staff && <button aria-current={tab === 'admin'} onClick={() => nav('admin')}>🛠️ Quản trị</button>}</nav>
    <main>
      {error && <p role="alert">Không tải được dữ liệu. <button className="link" onClick={load}>Thử lại</button></p>}
      {tab === 'ex' ? <Exercises /> : tab === 'skills' ? <Skills /> : tab === 'practice' ? <Practice /> : tab === 'rank' ? <Achievements /> : tab === 'admin' && staff ? <Admin /> : tab === 'me' ? <section><h2>Hồ sơ</h2><p>{email}</p><p>⭐ {xp} XP · {done.length} bài hoàn thành</p>
          <button className="primary" onClick={() => supabase!.auth.signOut()}>Đăng xuất</button></section>
      : open ? <Lesson lesson={open} back={() => nav('path')} />
      : <section><h2>Lộ trình của bạn</h2><p>⭐ {xp} XP</p>
          {!lessons ? <p>Đang tải…</p> : !lessons.length ? <p>Chưa có bài học. Hãy chạy seed.sql.</p> : <>
            <Placement onDone={load} />
            <progress value={done.length} max={lessons.length} />
            {lessons.map(l => { const ok = done.includes(l.id), lock = !ok && l.id !== next?.id && l.level >= placed
              return <button className="tile lesson" key={l.id} disabled={lock} onClick={() => setOpen(l)}>
                <b>{l.level} · {l.title}</b><span>{ok ? '✅ Hoàn thành' : lock ? '🔒 Đang khóa' : '▶ Học ngay'}</span></button> })}
          </>}
        </section>}
    </main></div>)
}
