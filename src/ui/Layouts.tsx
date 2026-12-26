import { AdminHeader, AdminBreadcrumb, StudentHeader, StaffHeader } from './Headers'
import { StaffSidebar, StudentSidebar } from './Sidebars'
import { router, type Screen } from '../routing/router'
import { RouteContent } from '../dashboards/RouteContent'

function DrawerOverlay({student = false}: {student?: boolean}) {
  const className = 'sidebar-overlay' + (student ? ' stu-sidebar-overlay' : '')
  return <div className={className + (router.mobileSidebarOpen ? ' active' : '')}
    id="sidebar-overlay" onClick={() => router.toggleSidebar()} />
}

export function AuthenticatedScreen({screen}: {screen: Screen}) {
  const {user, workspace} = screen
  const count = notificationService.getUnreadCount(user)
  const badge = notificationService.getBadgeText(user)
  if (user.role === 'ADMIN') {

    return <div className="main-layout admin-shell">
      <div className="main-wrapper admin-main-wrapper">
        <header className="admin-header"><AdminHeader user={user} unreadCount={count} badgeText={badge} /></header>
        <AdminBreadcrumb />
        <RouteContent className="content-area admin-content-area" screen={screen} />
      </div>
    </div>
  }

  const open = router.mobileSidebarOpen
  if (workspace) {
    return <div className="main-layout stu-shell">
      <a href="#view-container" className="stu-sr-only">Skip to main content</a>
      <header className="stu-header"><StudentHeader user={user} ws={workspace} unreadCount={count} badgeText={badge} /></header>
      <div className="stu-body">
        <DrawerOverlay student />
        <aside className={'sidebar stu-sidebar' + (open ? ' mobile-open' : '')}
          id="sidebar"><StudentSidebar ws={workspace} unreadCount={count} badgeText={badge} /></aside>
        <div className="main-wrapper stu-main-wrapper">
          <RouteContent className="content-area stu-content-area" screen={screen} />
        </div>
      </div>
    </div>
  }

  return <div className="main-layout">
    <DrawerOverlay />
    <aside className={'sidebar' + (open ? ' mobile-open' : '')}
      id="sidebar"><StaffSidebar user={user} /></aside>
    <div className="main-wrapper">
      <header className="navbar"><StaffHeader user={user} unreadCount={count} badgeText={badge} /></header>
      <RouteContent className="content-area" screen={screen} />
    </div>
  </div>
}
