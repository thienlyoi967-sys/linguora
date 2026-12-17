import { createClient } from 'npm:@supabase/supabase-js@2'
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' }
const env = (k: string) => Deno.env.get(k)!
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  const fail = () => Response.json({ error: 'invalid' }, { status: 401, headers })
  const { username, password } = await req.json().catch(() => ({}))
  if (!/^\w{3,20}$/.test(username ?? '') || typeof password !== 'string') return fail()
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { data: p } = await admin.from('profiles').select('id').eq('username', username).maybeSingle()
  if (!p) return fail()
  const { data: u } = await admin.auth.admin.getUserById(p.id)
  const anon = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { auth: { persistSession: false } })
  const { data, error } = await anon.auth.signInWithPassword({ email: u.user!.email!, password })
  if (error || !data.session) return fail()
  return Response.json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }, { headers })
})
