import { installOverlayBridge, SharedOverlays } from './ui/Overlays'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApplicationShell } from './ApplicationShell'
import { router } from './routing/router'

function bootstrap() {
  const root = document.getElementById('app')
  if (!root) throw new Error('Missing #app')
  installOverlayBridge()
  createRoot(root).render(<StrictMode><ApplicationShell root={root} /><SharedOverlays /></StrictMode>)
}

// Classic callers resolve App at event time. Only this entry mounts the app.
window.App = router
document.addEventListener('DOMContentLoaded', bootstrap, {once: true})
