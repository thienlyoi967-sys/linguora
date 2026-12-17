import { useState } from 'react'
import { supabase } from '../lib/supabase'
type Q = { id: number; prompt: string; options: string[] }
export function Placement({ onDone }: { onDone: () => void }) {
  const [qs, setQs] = useState<Q[]>()
  const [ans, setAns] = useState<Record<number, number>>({})
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  async function start() {
    const r = await supabase!.rpc('get_placement')
    if (r.error) setNote('Không tải được đề.'); else { setQs(r.data); setAns({}); setNote('') }
  }
  async function submit() {
    setBusy(true)
    const r = await supabase!.rpc('submit_placement', { answers: ans })
    if (r.error) setNote('Chưa nộp được, thử lại nhé.')
    else { setNote(`🎯 Bạn nên bắt đầu từ ${r.data}. Kết quả này chỉ để tham khảo.`); setQs(undefined); onDone() }
    setBusy(false)
  }
  return (<>
    {!qs && <button className="tile" onClick={start}>📝 Kiểm tra đầu vào (18 câu)</button>}
    {note && <p role="status">{note}</p>}
    {qs && <>
      {qs.map((q, i) => <fieldset key={q.id}><legend>{i + 1}. {q.prompt}</legend>
        {q.options.map((o, j) => <label key={o}><input type="radio" name={`p${q.id}`} onChange={() => setAns({ ...ans, [q.id]: j + 1 })} /> {o}</label>)}</fieldset>)}
      <p>Đã chọn {Object.keys(ans).length}/{qs.length}. Muốn nhận thưởng LP thì trả lời hết các câu.</p>
      <button className="primary" disabled={busy} onClick={submit}>Nộp bài kiểm tra</button>
    </>}
  </>)
}
