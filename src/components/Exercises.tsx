import { useState } from 'react'
import { askAI } from './Tutor'
type Item = { q: string; a: string; why: string }
const FILL: Item[] = [{ q: 'She ___ (go) to school every day.', a: 'goes', why: 'Chủ ngữ she ở hiện tại đơn: động từ thêm -es.' }, { q: 'I ___ (see) him yesterday.', a: 'saw', why: 'yesterday → quá khứ đơn; see → saw.' }]
const FIX: Item[] = [{ q: 'He don’t like milk.', a: 'He doesn’t like milk.', why: 'He đi với doesn’t.' }, { q: 'There is three books.', a: 'There are three books.', why: 'Danh từ số nhiều đi với are.' }]
const BUILD: Item[] = [{ q: 'đi / Tôi đi học bằng xe buýt', a: 'I go to school by bus', why: 'S + V + nơi chốn + phương tiện.' }, { q: 'Cô ấy chưa bao giờ đến Huế', a: 'She has never been to Hue', why: 'has + never + V3 cho trải nghiệm.' }]
const READ = 'Mai lives in Da Nang. Every morning she walks to the beach before school. She wants to be a marine biologist because she loves the sea.'
const READQ: Item[] = [{ q: 'Where does Mai live?', a: 'Da Nang', why: 'Câu đầu: Mai lives in Da Nang.' }, { q: 'When does she walk to the beach?', a: 'before school', why: 'Câu hai: every morning, before school.' }]
const norm = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/[.!?]/g, '').replace(/\s+/g, ' ').trim()
function One({ item, words }: { item: Item; words?: boolean }) {
  const [v, setV] = useState('')
  const [done, setDone] = useState(false)
  const [bank] = useState(() => item.a.split(' ').sort(() => Math.random() - .5))
  const [used, setUsed] = useState<number[]>([])
  const value = words ? used.map(i => bank[i]).join(' ') : v
  return (<fieldset><legend>{item.q.replace('đi / ', '')}</legend>
    {words ? <><p>{value || 'Chạm các từ theo đúng thứ tự'}</p><div className="chips">{bank.map((w, i) => <button key={i} disabled={used.includes(i)} onClick={() => { setUsed([...used, i]); setDone(false) }}>{w}</button>)}<button onClick={() => { setUsed([]); setDone(false) }}>↺ Làm lại</button></div></>
      : <input aria-label="Câu trả lời" value={v} onChange={e => { setV(e.target.value); setDone(false) }} />}
    <button className="link" disabled={!value} onClick={() => setDone(true)}>Kiểm tra</button>
    {done && <p role="status">{norm(value) === norm(item.a) ? '✅ Đúng!' : `❌ Đáp án: ${item.a}`} {item.why}</p>}
  </fieldset>)
}
function Writing() {
  const [text, setText] = useState(() => localStorage.getItem('draft') ?? '')
  const [out, setOut] = useState('')
  const [busy, setBusy] = useState(false)
  async function grade() {
    setBusy(true)
    try { setOut(await askAI([{ role: 'user', text: `Chấm ngữ pháp, từ vựng, mạch lạc:\n${text}` }], 'B1')) } catch (e) { setOut((e as Error).message) }
    setBusy(false)
  }
  return (<><p>Đề: Viết về một ngày của bạn (50–120 từ).</p>
    <textarea aria-label="Bài viết" rows={8} maxLength={900} value={text} onChange={e => { setText(e.target.value); localStorage.setItem('draft', e.target.value) }} />
    <p>{text.trim() ? text.trim().split(/\s+/).length : 0} từ · nháp tự lưu</p>
    <button className="primary" disabled={busy || !text.trim()} onClick={grade}>{busy ? 'Đang chấm…' : 'Nhờ AI chấm'}</button>
    {out && <p className="bubble">{out}</p>}</>)
}
const TABS = ['Điền từ', 'Tìm lỗi sai', 'Ghép câu', 'Reading', 'Writing']
export function Exercises() {
  const [t, setT] = useState(0)
  return (<section><h2>✍️ Bài tập</h2>
    <div className="chips">{TABS.map((n, i) => <button key={n} aria-pressed={t === i} onClick={() => setT(i)}>{n}</button>)}</div>
    {t === 4 ? <Writing /> : <>{t === 3 && <p className="bubble">{READ}</p>}
      {[FILL, FIX, BUILD, READQ][t].map(x => <One key={x.q} item={x} words={t === 2} />)}</>}
  </section>)
}
