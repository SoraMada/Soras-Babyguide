import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import './index.css'

// In der Android-App liegen alle Dateien schon auf dem Gerät. Ein Service Worker
// würde dort nach einem App-Update nur veraltete Dateien ausliefern.
if (!('Capacitor' in window))
  registerSW({
    immediate: true,
    // Neue Version ist da: neu laden, aber niemanden beim Suchen oder Lesen unterbrechen.
    // Sonst gilt sie ab dem nächsten Öffnen.
    onNeedReload() {
      const busy = document.querySelector('dialog, article, [aria-pressed=true], input[type=search]:not(:placeholder-shown)')
      if (!busy) location.reload()
    },
  })

createRoot(document.getElementById('root')!).render(<App />)
