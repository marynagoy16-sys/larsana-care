import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { reloadForNewVersion } from '@/lib/appUpdate'
import { bootstrapNativeShell } from '@/lib/native'

window.addEventListener('vite:preloadError', () => {
  reloadForNewVersion()
})

void bootstrapNativeShell()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
