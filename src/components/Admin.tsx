import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { L } from './Lesson'
type Row = L & { position: number; published: boolean }
type Form = { id?: number; level: string; position: number; title: string; grammar: string; words: string; quiz: string }
function parse(f: Form) {
  const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean)
  const words = lines(f.words).map(line => {
    const [en, vi] = line.split('=').map(x => x.trim()); if (!en || !vi) throw new Error(`Từ vựng sai định dạng: ${line}`); return [en, vi] })
  const questions = lines(f.quiz).map(line => {
    const [prompt, ...raw] = line.split('|').map(x => x.trim())
    const right = raw.filter(o => o.startsWith('*'))
    if (!prompt || raw.length < 2 || right.length !== 1) throw new Error(`Câu hỏi cần 2 lựa chọn trở lên và đúng 1 dấu *: ${line}`)
    return { prompt, options: raw.map(o => o.replace(/^\*/, '')), answer: raw.indexOf(right[0]) + 1 } })
  return { words, questions }
}
export function Admin() {
  const [rows, setRows] = useState<Row[]>([])
  const [f, setF] = useState<Form>()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    const r = await supabase!.from('lessons').select('*').order('position')
    if (r.error) setNote(r.error.message); else setRows(r.data)
  }, [])
  useEffect(() => { void load() }, [load])
  async function edit(l: Row) {
    const r = await supabase!.rpc('admin_get_questions', { l: l.id })
    if (r.error) return setNote(r.error.message)
    setNote('')
    setF({ ...l, words: l.words.map(w => w.join(' = ')).join('\n'),
      quiz: (r.data as { prompt: string; options: string[]; answer: number }[]).map(q => [q.prompt, ...q.options.map((o, i) => (i + 1 === q.answer ? '*' : '') + o)].join(' | ')).join('\n') })
  }
  async function save(published: boolean) {
    if (!f) return
    setBusy(true)
    try {
      const { error } = await supabase!.rpc('admin_save_lesson', { p: { ...f, ...parse(f), published } })
      if (error) throw new Error(error.code === '23505' ? 'Thứ tự này đã có bài khác.' : error.message)
      setF(undefined); setNote(published ? 'Đã xuất bản.' : 'Đã lưu nháp.'); await load()
    } catch (e) { setNote((e as Error).message) }
    setBusy(false)
  }
  async function remove(id: number) {
    const { error } = await supabase!.rpc('admin_delete_lesson', { l: id })
    setNote(error ? error.message : 'Đã xóa.'); if (!error) { setF(undefined); await load() }
  }
  const [confirm, setConfirm] = useState(false)
  const input = (k: 'title' | 'grammar' | 'words' | 'quiz', label: string, rows = 1) => (
    <label>{label}<textarea rows={rows} value={f![k]} onChange={e => setF({ ...f!, [k]: e.target.value })} /></label>)
  return (<section>
    <h2>Quản lý bài học</h2>{note && <p role="status">{note}</p>}
    {!f ? <>
      <button className="primary" onClick={() => setF({ level: 'A1', position: Math.max(0, ...rows.map(r => r.position)) + 1, title: '', grammar: '', words: '', quiz: '' })}>+ Bài mới</button>
      {rows.map(l => <button className="tile" key={l.id} onClick={() => edit(l)}><b>{l.position}. {l.level} · {l.title}</b><span>{l.published ? '🟢 Đã xuất bản' : '📝 Nháp'}</span></button>)}
    </> : <>
      <button className="link" onClick={() => { setF(undefined); setConfirm(false) }}>‹ Danh sách</button>
      <label>Cấp độ<select value={f.level} onChange={e => setF({ ...f, level: e.target.value })}>{['A1','A2','B1','B2','C1','C2'].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Thứ tự<input type="number" min={1} value={f.position} onChange={e => setF({ ...f, position: +e.target.value })} /></label>
      {input('title', 'Tiêu đề')}{input('grammar', 'Ngữ pháp', 4)}
      {input('words', 'Từ vựng, mỗi dòng: hello = xin chào', 5)}
      {input('quiz', 'Câu hỏi, mỗi dòng: I ___ a student. | *am | is', 6)}
      <button className="primary" disabled={busy} onClick={() => save(true)}>Xuất bản</button>
      <button className="tile" disabled={busy} onClick={() => save(false)}>Lưu nháp</button>
      {f.id && <button className="err" onClick={() => confirm ? remove(f.id!) : setConfirm(true)}>{confirm ? 'Bấm lần nữa để xóa vĩnh viễn' : 'Xóa bài'}</button>}
    </>}
  </section>)
}
