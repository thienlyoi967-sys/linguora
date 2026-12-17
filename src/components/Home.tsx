import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Side } from './Side'
import type { Target } from './Tutor'
const QUICK: [string, string, Target][] = [['📘', 'Học khóa học theo lộ trình', 'path'], ['🎮', 'Luyện tập với bài tập', 'ex'], ['📋', 'Làm bài kiểm tra thử trình độ', 'path'], ['🎙️', 'Luyện nói cùng AI', 'ai'], ['⭐', 'Xem thành tích và huy hiệu', 'rank']]
const COURSES = [['A1 – A2', 'Tiếng Anh cơ bản', 'Bắt đầu từ những điều đơn giản nhất'], ['B1 – B2', 'Giao tiếp thực tế', 'Tự tin nói tiếng Anh trong mọi tình huống'], ['B2 – C1', 'Ngữ pháp nâng cao', 'Nắm vững ngữ pháp và sử dụng linh hoạt'], ['C1 – C2', 'Tiếng Anh học thuật', 'Chinh phục học thuật và sự nghiệp']]
const ASKS = [['Giải thích ngữ pháp', 'Giải thích ngữ pháp: '], ['Luyện từ vựng', 'Dạy mình từ vựng về: '], ['Luyện nói tiếng Anh', 'Luyện hội thoại tiếng Anh về: '], ['Làm bài tập', 'Tạo bài tập về: ']]
const vnDay = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
type P = { email: string; percent: number; level: string; xp: number; done: number; go: (t: Target) => void }
export function Home({ email, percent, level, xp, done, go }: P) {
  const [streak, setStreak] = useState(0)
  const [days, setDays] = useState<string[]>([])
  const [text, setText] = useState('')
  const name = email.split('@')[0]
  useEffect(() => {
    void supabase?.rpc('my_stats').then(r => setStreak(r.data?.streak ?? 0))
    void supabase?.from('study_days').select('day').gte('day', vnDay(-7)).then(r => setDays((r.data ?? []).map(x => x.day)))
  }, [])
  const monday = -((new Date(vnDay()).getUTCDay() + 6) % 7)
  const ask = (t: string) => { sessionStorage.setItem('ask', t); go('ai') }
  const badges = [['👑', 'Bài học đầu tiên', done >= 1], ['🔥', 'Chuỗi 7 ngày', streak >= 7], ['⭐', '100 XP', xp >= 100], ['🛡️', '10 bài học', done >= 10]] as const
  return (<div className="dash">
    <Side current="home" go={go} />
    <main>
      <section className="heroCard">
        <img src="/dash.jpg" alt="" />
        <div className="hi"><h1>Xin chào, <em>{name}!</em> 👋</h1><p>Cùng LINGUORA chinh phục tiếng Anh và khám phá thế giới nhé!</p><button className="gold" onClick={() => go('path')}>▶ Bắt đầu học ngay →</button></div>
        <div className="pane prog"><h3>📊 Tiến độ học tập của bạn</h3><b>{percent}%</b><progress max={100} value={percent} /><p>⭐ {xp} XP · 🎖️ Cấp độ hiện tại: <strong>{level}</strong></p></div>
        <div className="pane week"><h3>🔥 Chuỗi ngày học</h3><b>{streak} ngày</b><ol>{['T2','T3','T4','T5','T6','T7','CN'].map((d, i) => <li key={d}>{d}<i>{days.includes(vnDay(monday + i)) ? '✅' : '⚪'}</i></li>)}</ol></div>
      </section>
      <div className="quickRow">{QUICK.map(([i, n, t]) => <button key={n} onClick={() => go(t)}><i>{i}</i>{n}<u>→</u></button>)}</div>
      <div className="cols">
        <div>
          <section className="pane"><h3>⭐ Khóa học nổi bật <button className="more" onClick={() => go('path')}>Xem tất cả →</button></h3>
            <div className="courses">{COURSES.map(([l, t, d], i) => <button key={t} onClick={() => go('path')}><img src={`/course${i}.jpg`} alt="" /><span>{l}</span><b>{t}</b>{d}</button>)}</div></section>
          <div className="two">
            <section className="pane"><h3>📅 Bài tập hôm nay</h3><p>Ôn lại từ vựng đến hạn</p><button className="blue" onClick={() => go('practice')}>Bắt đầu →</button></section>
            <section className="pane"><h3>🏆 Thành tựu của bạn</h3><ul>{badges.map(([i, n, ok]) => <li key={n} className={ok ? '' : 'off'}><i>{ok ? i : '🔒'}</i>{n}</li>)}</ul></section>
          </div>
        </div>
        <section className="pane aiBox"><h3>🤖 Gia sư AI của bạn</h3><p>Xin chào {name}!<br />Bạn muốn học gì hôm nay?</p>
          {ASKS.map(([n, v]) => <button key={n} onClick={() => ask(v)}>{n} →</button>)}
          <div><input aria-label="Câu hỏi" placeholder="Nhập câu hỏi của bạn..." value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && text.trim()) ask(text) }} /><button aria-label="Gửi" disabled={!text.trim()} onClick={() => ask(text)}>➤</button></div></section>
      </div>
    </main>
  </div>)
}
