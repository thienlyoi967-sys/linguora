import { useState } from 'react'
import { supabase } from '../lib/supabase'
export function WordCheck({ onCorrect }: { onCorrect: () => void }) {
  const [q, setQ] = useState<{ word: string; options: string[] }>()
  const [note, setNote] = useState('')
  async function next() {
    const r = await supabase!.rpc('word_question')
    if (r.error) { setQ(undefined); setNote(r.error.message) } else setQ(r.data)
  }
  async function answer(choice: string) {
    setQ(undefined)
    const r = await supabase!.rpc('word_answer', { choice })
    setNote(r.data ? '✅ Đúng!' : '❌ Chưa đúng'); if (r.data) onCorrect()
    await next()
  }
  return (<section className="pane"><h3>📖 Kiểm tra từ</h3>{note && <p role="status">{note}</p>}
    {q ? <><p><b>{q.word}</b> nghĩa là gì?</p>{q.options.map(o => <button key={o} onClick={() => answer(o)}>{o}</button>)}</> : <button onClick={next}>Lấy câu hỏi</button>}</section>)
}
