import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Quest } from './Games'
import { Vocab } from './Vocab'
type W = [string, string]
const shuffle = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1])
function Match({ words }: { words: W[] }) {
  const deal = () => { const pick = shuffle(words).slice(0, 5); return { pick, right: shuffle(pick), start: Date.now() } }
  const [g, setG] = useState(deal)
  const [sel, setSel] = useState<string>()
  const [done, setDone] = useState<string[]>([])
  const [miss, setMiss] = useState(0)
  const [time, setTime] = useState(0)
  const win = done.length === g.pick.length
  useEffect(() => { if (win) return; const t = setInterval(() => setTime(Math.floor((Date.now() - g.start) / 1000)), 500); return () => clearInterval(t) }, [g, win])
  function answer(en: string) {
    if (!sel) return
    if (sel === en) setDone([...done, en]); else setMiss(miss + 1)
    setSel(undefined)
  }
  return (<>
    <p>⏱ {time}s · Sai {miss} lần</p>
    <div className="grid">{g.pick.map(([en], i) => { const [ren, rvi] = g.right[i]
      return [<button className={`tile ${sel === en ? 'on' : ''}`} key={en} disabled={done.includes(en)} onClick={() => setSel(en)}>{en}</button>,
        <button className="tile" key={`v${ren}`} disabled={done.includes(ren)} onClick={() => answer(ren)}>{rvi}</button>] })}</div>
    {win && <><p role="status">🎉 Xong trong {time} giây!</p><button className="primary" onClick={() => { setG(deal()); setDone([]); setMiss(0); setTime(0) }}>Chơi lại</button></>}
  </>)
}
export function Practice() {
  const [words, setWords] = useState<W[]>()
  const [due, setDue] = useState<W[]>([])
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState(0)
  const [error, setError] = useState(false)
  useEffect(() => {
    const sb = supabase!
    Promise.all([sb.from('lessons').select('words').eq('published', true), sb.from('reviews').select('word,due')]).then(([l, r]) => {
      setError(!!(l.error || r.error))
      const all = [...new Map((l.data ?? []).flatMap(x => x.words as W[])).entries()] as W[]
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
      const later = new Set((r.data ?? []).filter(x => x.due > today).map(x => x.word))
      setWords(all); setDue(all.filter(w => !later.has(w[0])))
    })
  }, [])
  async function grade(known: boolean) {
    setBusy(true)
    const { error } = await supabase!.rpc('review_word', { w: due[0][0], known })
    setError(!!error)
    if (!error) { setDue(known ? due.slice(1) : [...due.slice(1), due[0]]); setShow(false) }
    setBusy(false)
  }
  return (<section>
    <h2>Luyện tập</h2>
    {error && <p role="alert">Có lỗi khi tải hoặc lưu, hãy thử lại.</p>}
    <div className="chips">{['Ôn từ', 'Từ điển', 'Ghép từ', 'Xếp chữ', 'Nghe chọn nghĩa'].map((n, i) => <button key={n} aria-pressed={view === i} onClick={() => setView(i)}>{n}</button>)}</div>
    {!words ? <p>Đang tải…</p> : !words.length ? <p>Chưa có từ vựng.</p> : view === 1 ? <Vocab words={words} /> : view === 2 ? <Match words={words} /> : view > 2 ? <Quest key={view} words={words} listen={view === 4} />
      : !due.length ? <p>✅ Hôm nay ôn xong rồi!</p> : <>
        <p>Còn {due.length} từ</p>
        <button className="tile" onClick={() => setShow(!show)}><b>{show ? due[0][1] : due[0][0]}</b><span>Chạm để lật</span></button>
        {show && <div className="grid"><button className="tile" disabled={busy} onClick={() => grade(false)}>😅 Chưa nhớ</button>
          <button className="tile" disabled={busy} onClick={() => grade(true)}>😎 Nhớ rồi</button></div>}
      </>}
  </section>)
}
