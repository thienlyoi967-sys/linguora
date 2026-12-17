import { useEffect, useState } from 'react'
import { Side } from './Side'
import { supabase } from '../lib/supabase'
type M = { role: 'user' | 'model'; text: string }
// Điểm nối API duy nhất: supabase/functions/tutor
export async function askAI(messages: M[], level: string, image?: { mime: string; data: string }) {
  const r = await supabase!.functions.invoke('tutor', { body: { messages, level, image } })
  if (r.error || r.data?.error) throw new Error(r.data?.error ?? 'Chưa kết nối được AI. Hãy cài API.')
  return r.data.text as string
}
const CHIPS = [['⚡ Giải thích ngữ pháp', 'Giải thích ngữ pháp: '], ['📖 Luyện từ vựng', 'Dạy mình từ vựng về chủ đề: '], ['💬 Luyện nói tiếng Anh', 'Đóng vai và luyện hội thoại tiếng Anh về: '], ['✅ Làm bài tập', 'Tạo 5 bài tập về: ']]
export type Target = 'rewards' | 'home' | 'ai' | 'practice' | 'ex' | 'skills' | 'path' | 'rank' | 'me'
const KEY = 'tutor-history'
const load = (): M[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] } }
const rich = (t: string) => t.split('**').map((x, i) => i % 2 ? <b key={i}>{x}</b> : x)
export function Tutor({ go, email, percent }: { go: (t: Target) => void; email: string; percent: number }) {
  const [msgs, setMsgs] = useState<M[]>(load)
  const [text, setText] = useState(() => sessionStorage.getItem('ask') ?? '')
  useEffect(() => sessionStorage.removeItem('ask'), [])
  const [level, setLevel] = useState('A1')
  const [image, setImage] = useState<{ mime: string; data: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [streak, setStreak] = useState<number>()
  const name = email.split('@')[0]
  useEffect(() => { void supabase?.rpc('my_stats').then(r => setStreak(r.data?.streak)) }, [])
  const save = (m: M[]) => { setMsgs(m); try { localStorage.setItem(KEY, JSON.stringify(m.slice(-30))) } catch { /* đầy bộ nhớ */ } }
  function pick(file?: File) {
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 3e6) return setError('Chọn ảnh PNG, JPG hoặc WEBP dưới 3 MB.')
    const fr = new FileReader(); fr.onload = () => { setImage({ mime: file.type, data: String(fr.result).split(',')[1] }); setError('') }; fr.readAsDataURL(file)
  }
  async function send() {
    if (busy || !text.trim()) return
    const next: M[] = [...msgs, { role: 'user', text: text.trim() }]
    setBusy(true); setError('')
    try { const a = await askAI(next, level, image); save([...next, { role: 'model', text: a.slice(0, 1000) }]); setText(''); setImage(undefined) }
    catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  return (<div className="ai">
    <Side current="ai" go={go} />
    <main className="chat">
      <div className="bar"><select aria-label="Trình độ" value={level} onChange={e => setLevel(e.target.value)}>{['A1','A2','B1','B2','C1','C2'].map(x => <option key={x}>{x}</option>)}</select>
        {!!msgs.length && <button onClick={() => save([])}>🗑 Xóa lịch sử</button>}<button onClick={() => go('me')}>👤 {name}</button></div>
      <div className="hello"><img src="/tutor.jpg" alt="" /><p><b>Xin chào, {name}! 👋</b>Mình là AI Gia Sư của LINGUORA.<br />Bạn muốn học gì hôm nay?</p></div>
      <div className="quick">{CHIPS.map(([n, v]) => <button key={n} onClick={() => setText(v)}>{n}</button>)}</div>
      <div className="log" aria-live="polite">{msgs.map((m, i) => <p key={i} className={m.role}>{m.role === 'model' && <img src="/icon.png" alt="AI" />}<span>{rich(m.text)}</span></p>)}
        {busy && <p>Đang trả lời…</p>}{error && <p role="alert">{error}</p>}</div>
      {image && <p>📎 Đã đính kèm ảnh <button onClick={() => setImage(undefined)}>Bỏ ✕</button></p>}
      <div className="ask"><label aria-label="Đính kèm ảnh">📎<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e => pick(e.target.files?.[0])} /></label>
        <input aria-label="Câu hỏi" placeholder="Nhập câu hỏi của bạn..." maxLength={1000} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void send() }} />
        <button aria-label="Gửi" disabled={busy || !text.trim()} onClick={send}>➤</button></div>
    </main>
    <aside className="right">
      <div className="panel"><h3>📊 Tiến độ học tập</h3><div className="ring" style={{ background: `conic-gradient(#2fe6a0 ${percent}%, #2a3a9c 0)` }}><b>{percent}%</b></div>
        <p>🔥 Chuỗi ngày học: <b>{streak ?? '–'} ngày</b></p><button onClick={() => go('rank')}>Xem chi tiết →</button></div>
      <div className="panel"><h3>⭐ Tính năng nổi bật</h3><div className="tiles">
        <button onClick={() => setText('Mình muốn hỏi: ')}>✨<br />Hỏi đáp với AI</button><button onClick={() => go('skills')}>▶<br />Luyện nói</button>
        <button onClick={() => go('rank')}>📊<br />Theo dõi tiến độ</button><button onClick={() => go('rank')}>🏆<br />Tham gia thử thách</button></div></div>
      <div className="panel"><h3>Cùng LINGUORA chinh phục thế giới Anh ngữ!</h3><button onClick={() => go('path')}>Bắt đầu ngay →</button></div>
    </aside>
  </div>)
}
