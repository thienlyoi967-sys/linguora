import type { Target } from './Tutor'
const NAV: [string, string, Target][] = [['🏠', 'Trang chủ', 'home'], ['📘', 'Khóa học', 'path'], ['🎮', 'Luyện tập', 'practice'], ['✨', 'Gia sư AI', 'ai'], ['✍️', 'Bài tập', 'ex'], ['🎧', 'Nghe & Nói', 'skills'], ['🏆', 'Thành tích', 'rank'], ['🪙', 'Nhiệm vụ & Đổi gói', 'rewards'], ['⚙️', 'Cài đặt', 'me']]
export function Side({ current, go }: { current: Target; go: (t: Target) => void }) {
  return <aside className="side"><img src="/logo.png" alt="LINGUORA" /><nav>{NAV.map(([i, n, t]) => <button key={t} aria-current={t === current} onClick={() => go(t)}>{i} {n}</button>)}</nav></aside>
}
