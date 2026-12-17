import { useState } from 'react'
import { supabase } from '../lib/supabase'
type W = [string, string]
export const speak = (t: string) => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; speechSynthesis.speak(u) }
const mix = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1])
export function Quest({ words, listen }: { words: W[]; listen?: boolean }) {
  const make = () => { const [w, ...rest] = mix(words); return { w, options: mix([w, ...rest.slice(0, 3)]), letters: mix(w[0].split('')).join(' · ') } }
  const [r, setR] = useState(make)
  const [text, setText] = useState('')
  const [result, setResult] = useState<boolean>()
  const [score, setScore] = useState({ right: 0, total: 0 })
  function check(ok: boolean) { if (listen) void supabase?.rpc('listen_ping').then(); setResult(ok); setScore(s => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 })) }
  return (<>
    <p>Điểm: {score.right}/{score.total}</p>
    {listen ? <><button className="tile" onClick={() => speak(r.w[0])}>🔊 Nghe từ rồi chọn nghĩa</button>
        {r.options.map(o => <button className="tile" key={o[0]} disabled={result !== undefined} onClick={() => check(o[0] === r.w[0])}>{o[1]}</button>)}</>
      : <><p className="bubble">{r.letters}<br />Gợi ý: {r.w[1]}</p>
        <input className="search" aria-label="Từ của bạn" value={text} onChange={e => setText(e.target.value)} />
        <button className="primary" disabled={!text.trim() || result !== undefined} onClick={() => check(text.trim().toLowerCase() === r.w[0].toLowerCase())}>Kiểm tra</button></>}
    {result !== undefined && <><p role="status">{result ? '✅ Đúng!' : `❌ Đáp án: ${r.w[0]} – ${r.w[1]}`}</p>
      <button className="link" onClick={() => { setR(make()); setText(''); setResult(undefined) }}>Câu tiếp ›</button></>}
  </>)
}
