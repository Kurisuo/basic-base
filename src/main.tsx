import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './styles/tokens.css'
import './styles/base.css'
import App from './App'

// iOS Safari only applies :active styles once a touch listener exists, and
// every press state in the app depends on :active.
document.addEventListener('touchstart', () => {}, { passive: true })

// The installed app runs from its offline copy. Check for a newer version
// whenever it comes back to the foreground; when one is found, the page
// reloads into it.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update()
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
