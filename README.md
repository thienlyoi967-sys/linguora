# LINGUORA – Đăng nhập / Đăng ký
1. `npm install`, chép `.env.example` thành `.env`, điền URL và anon key của Supabase.
2. `supabase link`, `supabase db push`, `supabase functions deploy login-username --no-verify-jwt`
3. Supabase → Authentication: bật Email (Confirm email), Google, Apple; thêm URL site và `/reset-password` vào Redirect URLs.
4. `npm run dev` / `npm run build`. Netlify: build `npm run build`, publish `dist`, thêm 2 biến môi trường.

Lưu ý: đăng nhập bằng tên đăng nhập chưa có rate limit riêng; nên bổ sung trước khi ra mắt.

## Học tập
Sau `supabase db push`, chạy nội dung `supabase/seed.sql` trong SQL Editor.

## Cấp quyền Admin (chạy trong SQL Editor)
insert into user_roles select id, 'admin' from auth.users where email = 'EMAIL_CUA_BAN';

## Gia sư AI
supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=...
supabase functions deploy tutor

## Nội dung B1-C2
Chạy thêm `supabase/seed_levels.sql` trong SQL Editor.
