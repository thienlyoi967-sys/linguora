import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { speak } from './Games'
type D = { word: string; ipa?: string; example?: string; synonyms?: string; antonyms?: string }
export function Vocab({ words }: { words: [string, string][] }) {
  const [info, setInfo] = useState<D[]>([])
  const [fav, setFav] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [only, setOnly] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => { const sb = supabase!; Promise.all([sb.from('vocab_details').select('*'), sb.from('favorites').select('word')]).then(([a, b]) => {
    setError(!!(a.error || b.error)); setInfo(a.data ?? []); setFav((b.data ?? []).map(x => x.word)) }) }, [])
  async function toggle(word: string) {
    const has = fav.includes(word), t = supabase!.from('favorites')
    const r = has ? await t.delete().eq('word', word) : await t.insert({ word })
    if (r.error) return setError(true)
    setFav(f => has ? f.filter(x => x !== word) : [...f, word])
  }
  const list = words.filter(([en, vi]) => (!only || fav.includes(en)) && `${en} ${vi}`.toLowerCase().includes(q.toLowerCase()))
  return (<>
    {error && <p role="alert">Có lỗi khi tải hoặc lưu.</p>}
    <input className="search" aria-label="Tìm từ" placeholder="Tìm từ…" value={q} onChange={e => setQ(e.target.value)} />
    <label><span><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} /> Chỉ từ yêu thích</span></label>
    {!list.length && <p>Không có từ nào.</p>}
    {list.map(([en, vi]) => { const d = info.find(x => x.word === en)
      return <fieldset key={en}><legend><b>{en}</b> {d?.ipa}</legend>
        <p>{vi}</p>{d?.example && <p><i>{d.example}</i></p>}
        {d?.synonyms && <p>Đồng nghĩa: {d.synonyms}</p>}{d?.antonyms && <p>Trái nghĩa: {d.antonyms}</p>}
        <div className="chips"><button onClick={() => speak(en)}>🔊 Nghe</button><button aria-pressed={fav.includes(en)} onClick={() => toggle(en)}>⭐ Yêu thích</button></div>
      </fieldset> })}
  </>)
}
