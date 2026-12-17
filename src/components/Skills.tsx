import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
export function Skills() {
  const [words, setWords] = useState<[string, string][]>([])
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => { supabase!.from('lessons').select('words').eq('published', true).then(r => { if (r.error) setNote('Không tải được từ vựng.'); else setWords(r.data.flatMap(x => x.words)) }) }, [])
  if (!words.length) return <section><h2>Nghe & Nói</h2><p>{note || 'Chưa có từ vựng.'}</p></section>
  const [en, vi] = words[i % words.length]
  const check = (s: string) => { void supabase?.rpc('listen_ping').then(); setNote(s.toLowerCase().replace(/[.!?]/g, '').trim() === en.toLowerCase() ? `✅ Đúng: ${en} – ${vi}` : `Chưa khớp (${s}). Thử lại nhé!`) }
  const play = () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(en); u.lang = 'en-US'; speechSynthesis.speak(u) }
  function record() {
    const w = window as any, R = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!R) return setNote('Trình duyệt này không hỗ trợ nhận diện giọng nói.')
    const r = new R(); r.lang = 'en-US'
    r.onresult = (e: any) => check(e.results[0][0].transcript)
    r.onerror = () => setNote('Không nghe được, kiểm tra quyền micro.')
    r.start(); setNote('🎙️ Đang nghe…')
  }
  return (<section>
    <h2>Nghe & Nói</h2><p>Nghĩa: <b>{vi}</b></p>
    <button className="tile" onClick={play}>🔊 Nghe từ</button>
    <label>Gõ từ bạn nghe được<textarea rows={1} value={typed} onChange={e => setTyped(e.target.value)} /></label>
    <button className="primary" onClick={() => check(typed)}>Kiểm tra</button>
    <button className="tile" onClick={record}>🎙️ Đọc từ này</button>
    {note && <p role="status">{note}</p>}
    <button className="link" onClick={() => { setI(i + 1); setTyped(''); setNote('') }}>Từ tiếp theo ›</button>
  </section>)
}
