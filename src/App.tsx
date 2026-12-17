import { useEffect, useState } from 'react'
import { AuthCard, type Mode } from './components/AuthCard'
import { Dashboard } from './components/Dashboard'
import { Landing } from './components/Landing'
import { supabase } from './lib/supabase'
const P: Record<Mode, string> = { login: '/login', register: '/register', forgot: '/forgot-password', reset: '/reset-password' }
const read = () => (Object.keys(P) as Mode[]).find(m => P[m] === location.pathname) ?? 'login'
export default function App() {
  const [mode, setMode] = useState<Mode>(read)
  const [home, setHome] = useState(() => location.pathname === '/')
  const [email, setEmail] = useState<string>()
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const go = (m: Mode) => { history.pushState(null, '', P[m]); setMode(m); setHome(false); scrollTo(0, 0) }
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  useEffect(() => {
    const pop = () => { setMode(read()); setHome(location.pathname === '/') }; addEventListener('popstate', pop)
    const sub = supabase?.auth.onAuthStateChange((ev, s) => { setEmail(s?.user.email); if (ev === 'PASSWORD_RECOVERY') { setMode('reset'); setHome(false) } })
    return () => { removeEventListener('popstate', pop); sub?.data.subscription.unsubscribe() }
  }, [])
  if (email && mode !== 'reset') return <>
    <button className="theme" aria-label="Đổi giao diện sáng tối" aria-pressed={dark} onClick={() => setDark(!dark)}><span>☀</span><span>☾</span></button>
    <Dashboard email={email} />
  </>
  if (home && !email) return <Landing login={() => go('login')} register={() => go('register')} />
  return (
    <div className="page">
      <img className="hero" src="/hero.jpg" alt="LINGUORA – Learn English. Connect the World." />
      <button className="theme" aria-label="Đổi giao diện sáng tối" aria-pressed={dark} onClick={() => setDark(!dark)}><span>☀</span><span>☾</span></button>
      <AuthCard key={mode} mode={mode} go={go} />
    </div>)
}
