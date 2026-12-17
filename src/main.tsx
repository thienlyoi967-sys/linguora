import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './home.css'
import './tutor.css'
import './dash.css'
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
createRoot(document.getElementById('root')!).render(<App />)
