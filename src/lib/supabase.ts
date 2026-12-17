import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const setRemember = (v: boolean) => localStorage.setItem('remember', v ? '1' : '0')
const pick = (k: string) => k.endsWith('code-verifier') || localStorage.getItem('remember') !== '0' ? localStorage : sessionStorage
const storage = {
  getItem: (k: string) => pick(k).getItem(k),
  setItem: (k: string, v: string) => pick(k).setItem(k, v),
  removeItem: (k: string) => { localStorage.removeItem(k); sessionStorage.removeItem(k) },
}
export const supabase = url && key ? createClient(url, key, { auth: { storage, flowType: 'pkce' } }) : null
