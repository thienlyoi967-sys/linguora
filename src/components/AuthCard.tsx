import { useState, type FormEvent } from 'react'
import { supabase, setRemember } from '../lib/supabase'
export type Mode = 'login' | 'register' | 'forgot' | 'reset'
const T: Record<Mode, [string, string, string]> = {
  login: ['Chào mừng trở lại!', 'Đăng nhập để tiếp tục hành trình học tiếng Anh', 'Đăng nhập'],
  register: ['Tạo tài khoản', 'Bắt đầu hành trình học tiếng Anh', 'Đăng ký'],
  forgot: ['Quên mật khẩu?', 'Nhập email để nhận liên kết đặt lại', 'Gửi liên kết'],
  reset: ['Đặt lại mật khẩu', 'Nhập mật khẩu mới', 'Lưu mật khẩu'],
}
const vi = (m: string) => /invalid login/i.test(m) ? 'Sai tài khoản hoặc mật khẩu.' : /not confirmed/i.test(m) ? 'Email chưa được xác minh.' :
  /database error/i.test(m) ? 'Tên đăng nhập đã được dùng.' : /rate limit/i.test(m) ? 'Thử quá nhiều lần, hãy đợi một chút.' : m
export function AuthCard({ mode, go }: { mode: Mode; go: (m: Mode) => void }) {
  const [v, setV] = useState<Record<string, string>>({})
  const [remember, setR] = useState(true)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok?: boolean; t: string }>()
  const { id = '', user = '', pw = '', pw2 = '' } = v
  const field = (k: string, icon: string, label: string, type = 'text') => (
    <label className="field"><span aria-hidden>{icon}</span>
      <input required aria-label={label} placeholder={label} type={type === 'password' && show ? 'text' : type} value={v[k] ?? ''} onChange={e => setV({ ...v, [k]: e.target.value })} />
      {type === 'password' && <button type="button" aria-label="Ẩn hoặc hiện mật khẩu" onClick={() => setShow(!show)}>{show ? '👁' : '🙈'}</button>}
    </label>)
  async function run(job: () => Promise<string | void>) {
    if (!supabase) return setMsg({ t: 'Chưa cấu hình Supabase. Thêm khóa vào .env (xem README).' })
    setBusy(true); setMsg(undefined)
    try { const t = await job(); if (t) setMsg({ ok: true, t }) }
    catch (e) { setMsg({ t: vi(e instanceof Error ? e.message : 'Có lỗi xảy ra.') }) }
    finally { setBusy(false) }
  }
  const check = (r: { error: Error | null }) => { if (r.error) throw r.error }
  function submit(e: FormEvent) {
    e.preventDefault()
    if ((mode === 'register' || mode === 'reset') && (pw.length < 8 || pw !== pw2)) return setMsg({ t: 'Mật khẩu cần từ 8 ký tự và nhập lại phải khớp.' })
    if (mode === 'register' && !/^\w{3,20}$/.test(user)) return setMsg({ t: 'Tên đăng nhập gồm 3–20 chữ, số hoặc dấu _.' })
    void run(async () => {
      const sb = supabase!, email = id.trim()
      if (mode === 'login') {
        setRemember(remember)
        if (email.includes('@')) return check(await sb.auth.signInWithPassword({ email, password: pw }))
        const r = await sb.functions.invoke('login-username', { body: { username: email, password: pw } })
        if (r.error) throw new Error('Invalid login')
        check(await sb.auth.setSession(r.data))
      } else if (mode === 'register') {
        check(await sb.auth.signUp({ email, password: pw, options: { data: { username: user }, emailRedirectTo: location.origin } }))
        return 'Hãy kiểm tra email để xác minh tài khoản.'
      } else if (mode === 'forgot') {
        check(await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` }))
        return 'Nếu email tồn tại, liên kết đặt lại đã được gửi.'
      } else { check(await sb.auth.updateUser({ password: pw })); return 'Đã đổi mật khẩu.' }
    })
  }
  const oauth = (provider: 'google' | 'apple') => run(async () => {
    setRemember(remember); check(await supabase!.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin } }))
  })
  return (
    <main className={`card ${mode}`}>
      <img className="logo" src="/logo.png" alt="LINGUORA" />
      <h1>{T[mode][0]}</h1><p className="sub">{T[mode][1]}</p>
      <form onSubmit={submit}>
        {mode !== 'reset' && field('id', '👤', mode === 'login' ? 'Email hoặc tên đăng nhập' : 'Email', mode === 'login' ? 'text' : 'email')}
        {mode === 'register' && field('user', '🪪', 'Tên đăng nhập')}
        {mode !== 'forgot' && field('pw', '🔒', 'Mật khẩu', 'password')}
        {(mode === 'register' || mode === 'reset') && field('pw2', '🔒', 'Nhập lại mật khẩu', 'password')}
        {mode === 'login' && <div className="row">
          <label><input type="checkbox" checked={remember} onChange={e => setR(e.target.checked)} /> Nhớ tôi</label>
          <button type="button" className="link" onClick={() => go('forgot')}>Quên mật khẩu?</button></div>}
        {msg && <p role="alert" className={msg.ok ? 'ok' : 'err'}>{msg.t}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Đang xử lý…' : T[mode][2]}<i>→</i></button>
      </form>
      {(mode === 'login' || mode === 'register') && <>
        <div className="or">Hoặc</div>
        <button className="social" disabled={busy} onClick={() => oauth('google')}><b className="g">G</b>Tiếp tục với Google</button>
        <button className="social" disabled={busy} onClick={() => oauth('apple')}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M17 13c0-2 2-3 2-3-1-2-3-2-4-2s-2 1-3 1-2-1-3-1c-3 0-5 2-5 5 0 4 3 9 5 9 1 0 2-1 3-1s2 1 3 1c2 0 4-4 4-5 0 0-2-1-2-4zM15 6c1-1 1-2 1-4-1 0-3 1-4 3v2c1 0 2 0 3-1z"/></svg>Tiếp tục với Apple</button></>}
      <p className="foot">{mode === 'login' ? <>Chưa có tài khoản? <button className="link" onClick={() => go('register')}>Đăng ký ngay ›</button></>
        : <button className="link" onClick={() => go('login')}>‹ Về đăng nhập</button>}</p>
    </main>)
}
