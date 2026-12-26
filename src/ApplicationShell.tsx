import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import { LoginView } from './LoginView'
import { router } from './routing/router'
import { AuthenticatedScreen } from './ui/Layouts'

export function ApplicationShell({root}: {root: HTMLElement}) {
  const screen = useSyncExternalStore(router.subscribe,router.snapshot)
  useEffect(() => {
    let disposed = false
    let stop: (() => void) | undefined
    // Connect once the mount is committed. An aborted mount never touches Auth.
    queueMicrotask(() => { if (!disposed) stop = router.connect() })
    return () => { disposed = true; stop?.() }
  }, [])
  useLayoutEffect(() => {
    if (screen === undefined) return
    if (screen) root.dataset.role = screen.user.role
    else delete root.dataset.role
    if (screen?.workspace) root.dataset.workspace = screen.workspace
    else delete root.dataset.workspace
    document.title = (screen?.title ?? 'Sign In') + ' | CampusOne — Poornima Group of College'
  }, [root,screen])

  // The entry originally has an empty #app while the session resolves.
  if (screen === undefined) return null
  return screen ? <AuthenticatedScreen key={screen.layout} screen={screen} /> : <LoginView />
}
