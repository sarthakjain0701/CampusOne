import { useEffect } from 'react'
import { router, type Screen } from '../routing/router'

export type DashboardProps = {screen: Screen}
export type User = Screen['user']

// A model survives module visits just like the original dashboard fields.
// Retire it on sign-out, including another sign-in with the same UID.
export abstract class DashboardData {
  retired = false
  abstract load(user: User): void
  protected refresh() {
    const screen = router.snapshot()
    if (!this.retired && screen && screen.route === router.currentView &&
        (screen.route === 'dashboard' || screen.route === 'library-dashboard')) {
      void router.renderCurrentView()
    }
  }
}

export function useDashboard(data: DashboardData, {user, workspace, route}: Screen) {
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && !data.retired && router.currentView === route && !route.startsWith('admin-category/')) {
        data.load(user)
      }
    })
    return () => { cancelled = true }
  }, [data, user, workspace, route])
}
