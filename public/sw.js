// Chỉ lưu tệp cùng nguồn; không lưu dữ liệu Supabase
const C = 'linguora-v1'
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/icon.png', '/home.jpg']))))
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(r, copy)) } return res })
    .catch(async () => (await caches.match(r)) || (r.mode === 'navigate' ? caches.match('/') : Response.error())))
})
