import { createClient } from 'npm:@supabase/supabase-js@2'
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' }
const reply = (body: object) => Response.json(body, { headers })
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  const env = (k: string) => Deno.env.get(k) ?? ''
  if (!env('GEMINI_API_KEY') || !env('GEMINI_MODEL')) return reply({ error: 'Gia sư AI chưa được cấu hình.' })
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { messages, level, image } = await req.json().catch(() => ({}))
  const ok = Array.isArray(messages) && messages.length && ['A1','A2','B1','B2','C1','C2'].includes(level) &&
    messages.slice(-10).every(m => typeof m?.text === 'string' && m.text.length <= 1000)
  if (!ok) return reply({ error: 'Tin nhắn không hợp lệ.' })
  if (image && (!/^image\/(png|jpeg|webp)$/.test(image.mime) || typeof image.data !== 'string' || image.data.length > 4_100_000)) return reply({ error: 'Ảnh không hợp lệ.' })
  const take = await sb.rpc('ai_take')
  if (take.error || !take.data) return reply({ error: 'Bạn cần đăng nhập hoặc đã hết 30 lượt hôm nay.' })
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env('GEMINI_MODEL')}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `Bạn là gia sư tiếng Anh. Trình độ người học: ${level}. Giải thích bằng tiếng Việt, ví dụ bằng tiếng Anh, sửa lỗi nhẹ nhàng. Người học có thể là trẻ em: chỉ trao đổi nội dung phù hợp, không hỏi thông tin cá nhân.` }] },
      contents: messages.slice(-10).map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] as object[] })).map((c, i, a) => image && i === a.length - 1 ? { ...c, parts: [...c.parts, { inlineData: { mimeType: image.mime, data: image.data } }] } : c),
      safetySettings: ['HARASSMENT','HATE_SPEECH','SEXUALLY_EXPLICIT','DANGEROUS_CONTENT'].map(c => ({ category: `HARM_CATEGORY_${c}`, threshold: 'BLOCK_LOW_AND_ABOVE' })),
    }),
  })
  if (!res.ok) { console.error(res.status); return reply({ error: 'AI đang lỗi, thử lại sau.' }) }
  const data = await res.json()
  const { data: who } = await sb.auth.getUser()
  if (who.user) await createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY')).rpc('ai_done', { u: who.user.id })
  return reply({ text: data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') || 'Mình không trả lời được câu này.' })
})
