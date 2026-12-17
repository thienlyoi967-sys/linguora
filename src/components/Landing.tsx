import { useState } from 'react'
const NAV = ['🏠 Trang chủ', '📘 Khóa học', '🎮 Luyện tập', '🤖 Gia sư AI', '👥 Cộng đồng', '🏆 Bảng xếp hạng']
const CARDS = [['🤖', 'Gia sư AI', 'Giải đáp, hướng dẫn và luyện giao tiếp'], ['📖', 'Từ vựng', 'Học từ vựng thông minh với flashcard'],
  ['🎓', 'Ngữ pháp', 'Nắm vững ngữ pháp từ cơ bản đến nâng cao'], ['🎧', 'Nghe & Nói', 'Luyện nghe, phát âm và hội thoại tự tin'], ['🏆', 'Kiểm tra', 'Đánh giá trình độ và luyện đề thi']]
const LEVELS = [['A1', 'Người mới bắt đầu'], ['A2', 'Cơ bản'], ['B1', 'Trung cấp'], ['B2', 'Trung cao cấp'], ['C1', 'Nâng cao'], ['C2', 'Thành thạo']]
export function Landing({ login, register }: { login: () => void; register: () => void }) {
  const [note, setNote] = useState('')
  const soon = (n: string) => setNote(`${n}: sắp ra mắt ✨`)
  const ready = ['Từ vựng', 'Ngữ pháp', 'Gia sư AI', 'Nghe & Nói']
  return (<div className="home">
    <header>
      <span className="brand"><img src="/icon.png" alt="" /><b>LINGUORA<small>Học Tiếng Anh – Kết nối thế giới</small></b></span>
      <nav>{NAV.map((n, i) => <button key={n} className={i ? '' : 'on'} onClick={() => i === 0 ? scrollTo({ top: 0, behavior: 'smooth' }) : [1, 2, 3, 5].includes(i) ? login() : soon(n)}>{n}</button>)}</nav>
      <button className="out" onClick={login}>Đăng nhập</button><button className="fill" onClick={register}>Đăng ký</button>
    </header>
    <div className="top">
      <div className="intro">
        <span className="pill">✨ Nền tảng học tiếng Anh thông minh</span>
        <h1>Học Tiếng Anh<em>Kết nối thế giới</em></h1>
        <p>Cùng LINGUORA – học tiếng Anh dễ dàng hơn, hiệu quả hơn và tiến bộ mỗi ngày! 🚀</p>
        <button className="fill big" onClick={register}>🚀 Bắt đầu học ngay →</button>
        <button className="out big" onClick={() => soon('Video giới thiệu')}>▶ Xem video</button>
      </div>
      <img src="/home.jpg" alt="Cú mèo LINGUORA ngồi trên chồng sách" />
    </div>
    <div className="feats">{CARDS.map(([i, t, d]) => <button key={t} onClick={() => ready.includes(t) ? login() : soon(t)}><i>{i}</i><span><b>{t}</b>{d}</span><u>→</u></button>)}</div>
    <div className="bottom">
      <div className="box levels"><h3>👑 Hệ thống cấp độ chuẩn quốc tế</h3><ol>{LEVELS.map(([c, n]) => <li key={c}><b>{c}</b>{n}</li>)}</ol></div>
      <div className="box stats">{[['📚', '6', 'Cấp độ CEFR'], ['🧠', '5', 'Mốc ôn tập'], ['📱', '2', 'Máy tính & điện thoại']].map(([i, v, t]) => <p key={t}>{i}<b>{v}</b>{t}</p>)}</div>
      <div className="cta"><b>Bắt đầu hành trình</b>cùng LINGUORA ngay hôm nay! 🎁<button onClick={register}>Đăng ký miễn phí →</button></div>
    </div>
    {note && <button className="toast" role="status" onClick={() => setNote('')}>{note} ✕</button>}
  </div>)
}
