import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
export type L = { id: number; level: string; title: string; grammar: string; words: [string, string][] }
type Q = { id: number; prompt: string; options: string[] }
const speak = (t: string) => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; speechSynthesis.speak(u) }
export function Lesson({ lesson, back }: { lesson: L; back: () => void }) {
  const [qs, setQs] = useState<Q[]>([])
  const [ans, setAns] = useState<number[]>([])
  const [flip, setFlip] = useState<number>()
  const [note, setNote] = useState('Đang tải câu hỏi…')
  const [busy, setBusy] = useState(false)
  useEffect(() => { supabase!.rpc('get_quiz', { l: lesson.id }).then(r => { setQs(r.data ?? []); setNote(r.error ? 'Không tải được câu hỏi.' : r.data?.length ? '' : 'Chưa có câu hỏi.') }) }, [lesson.id])
  async function submit() {
    setBusy(true)
    const { data, error } = await supabase!.rpc('submit_quiz', { l: lesson.id, answers: qs.map((_, i) => ans[i]) })
    setNote(error ? 'Chưa nộp được, thử lại nhé.' : data >= 80 ? `🎉 Đạt ${data}%! Bài tiếp theo đã mở.` : `Được ${data}%, cần 80%. Thử lại nha 💪`)
    setBusy(false)
  }
  return (<section>
    <button className="link" onClick={back}>‹ Lộ trình</button>
    <h2>{lesson.title}</h2><p>{lesson.grammar}</p>
    <h3>Flashcards (chạm để lật)</h3>
    <div className="grid">{lesson.words.map(([en, vi], i) => <div className="tile" key={en}>
      <button onClick={() => setFlip(flip === i ? undefined : i)}><b>{flip === i ? vi : en}</b></button>
      <button aria-label={`Nghe ${en}`} onClick={() => speak(en)}>🔊</button></div>)}</div>
    <h3>Quiz</h3>
    {qs.map((q, i) => <fieldset key={q.id}><legend>{q.prompt}</legend>
      {q.options.map((o, j) => <label key={o}><input type="radio" name={`q${q.id}`} onChange={() => { const a = [...ans]; a[i] = j + 1; setAns(a) }} /> {o}</label>)}</fieldset>)}
    {note && <p role="status">{note}</p>}
    <button className="primary" disabled={busy || !qs.length || qs.some((_, i) => !ans[i])} onClick={submit}>Nộp bài</button>
  </section>)
}
