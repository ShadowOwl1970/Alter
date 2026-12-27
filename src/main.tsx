import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = createRoot(document.getElementById('root')!)
function unavailable() {
  root.render(<main style={{padding:'10vh 6vw',maxWidth:640,margin:'auto'}}>
    <h1>Alter couldn’t open</h1>
    <p>The browser app is temporarily unavailable. Try again later.</p>
    <button onClick={()=>location.reload()}>Try again</button>
  </main>)
}
if (import.meta.env.VITE_SUPABASE_URL &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  import('./App.tsx').then(({default: App}) => {
    root.render(<StrictMode><App /></StrictMode>)
  }).catch(unavailable)
} else {
  unavailable()
}
