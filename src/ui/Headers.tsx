import { useEffect, useState } from 'react'
import { adminDashboard } from '../dashboards/AdminDashboard'
import { studentDashboard } from '../dashboards/StudentData'
import { router, type Screen } from '../routing/router'
import { Icon, logoFallback } from './Icon'
import {
  filterLocalSearchItems,
  runRoleScopedRemoteSearch,
  mergeSearchResults,
  nextSearchRequestToken,
  isLatestSearchToken,
  type GlobalSearchResultItem
} from '../utils/globalSearch'

type HeaderProps = {user: Screen['user']; unreadCount: number; badgeText: string}
type Workspace = NonNullable<Screen['workspace']>

export function AdminHeader({user, unreadCount, badgeText}: HeaderProps) {
    const displayName = String(user && user.name ? user.name : 'Administrator');
    const displayEmail = String(user && user.email ? user.email : '');
    const initial = String(user && user.name ? user.name.trim().charAt(0).toUpperCase() : 'A');
    const isHome = router.currentView === 'dashboard';

    return (<><a href="#view-container" className="admin-sr-only">Skip to main content</a>
        <div className="admin-header-inner">
          <a href="#/dashboard" className="admin-brand" onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}>
            <span className="admin-brand-logo-wrap">
              <img
                src="assets/logo/CampusOne_Emblem.png"
                alt="CampusOne Logo"
                className="admin-brand-logo"
                onError={logoFallback}
               />
            </span>
            <span className="admin-brand-text">
              <span className="admin-brand-title-row">
                <span className="admin-brand-name">CampusOne</span>
                <span className="admin-brand-pill">Admin Portal</span>
              </span>
              <span className="admin-brand-tagline">One Campus, One Platform</span>
              <span className="admin-brand-institution">Poornima Group of College</span>
            </span>
          </a>

          <div className="admin-header-controls">
            <nav className="admin-header-nav" aria-label="Admin primary">
              <a
                href="#/dashboard"
                className="admin-home-btn"
                aria-current={isHome ? 'page' : undefined}
                onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}
              >
                <Icon name="home" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                <span>Home</span>
              </a>
            </nav>

            <div className="admin-module-search" role="search">
              <label htmlFor="admin-module-search-input" className="admin-sr-only">Search Admin modules</label>
              <Icon name="search" className="admin-search-icon" aria-hidden="true" />
              <input
                type="search"
                id="admin-module-search-input"
                className="admin-search-input"
                placeholder="Search modules..."
                autoComplete="off"
                aria-autocomplete="list"
                aria-controls="admin-search-results"
                onInput={event => { router.handleAdminModuleSearch(event.currentTarget.value) }}
                onFocus={event => { router.handleAdminModuleSearch(event.currentTarget.value) }}
                onKeyDown={event => { router.handleAdminSearchKeydown(event.nativeEvent) }}
               />
              <SearchResults prefix="admin" user={user} />
            </div>

            <div className="admin-header-actions">
              <div style={{position: "relative"}}>
                <button
                  type="button"
                  className="admin-icon-btn nav-icon-btn"
                  onClick={event => { router.toggleNotificationDropdown(event) }}
                  aria-label={`Notifications (${unreadCount} unread)`}
                >
                  <Icon name="bell" style={{width: "18px", height: "18px"}} aria-hidden="true" />
                  {unreadCount > 0 ? (<><span className="admin-notif-badge">{badgeText}</span></>) : ''}
                </button>

                <div id="pams-notif-dropdown" style={{display: router.menu.notifications ? "block" : "none", position: "absolute", right: "0", top: "50px", width: "360px", maxWidth: "90vw", background: "white", borderRadius: "14px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.04)", border: "1px solid var(--color-border)", zIndex: "1000", overflow: "hidden"}}>
                  <div style={{padding: "1rem 1.25rem", background: "var(--color-navy-dark)", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <div style={{fontWeight: "800", fontSize: "0.95rem"}}>Notifications ({unreadCount} unread)</div>
                    <a href="#/notifications" onClick={event => { router.navigateTo('notifications'); router.closeNotificationDropdown(); event.preventDefault() }} style={{color: "#60A5FA", fontSize: "0.8rem", fontWeight: "700", textDecoration: "none"}}>View All</a>
                  </div>
                  <div style={{maxHeight: "360px", overflowY: "auto", padding: "0.5rem 0"}}>
                    {<NotificationItems user={user} />}
                  </div>
                  <div style={{padding: "0.75rem", background: "#F8FAFC", borderTop: "1px solid var(--color-border)", textAlign: "center"}}>
                    <button type="button" className="btn-xs btn-primary" onClick={() => { router.navigateTo('notifications'); router.closeNotificationDropdown(); }} style={{width: "100%", justifyContent: "center", padding: "0.5rem", fontWeight: "800", borderRadius: "8px"}}>
                      Go to Notification Center
                    </button>
                  </div>
                </div>
              </div>

              <div className="admin-profile-wrap">
                <button
                  type="button"
                  id="admin-profile-btn"
                  className="admin-profile-btn"
                  aria-expanded={router.menu.profile}
                  aria-controls="admin-profile-dropdown"
                  aria-label={`Admin profile menu for ${displayName}`}
                  onClick={event => { router.toggleAdminProfileMenu(event) }}
                >
                  <span className="admin-profile-avatar" aria-hidden="true">{initial}</span>
                  <span className="admin-profile-meta">
                    <span className="admin-profile-name">{displayName}</span>
                    <span className="admin-profile-role">Administrator</span>
                  </span>
                  <Icon name="chevron-down" style={{width: "15px", height: "15px", opacity: "0.85"}} aria-hidden="true" />
                </button>

                <div id="admin-profile-dropdown" className="admin-profile-dropdown" hidden={!router.menu.profile}>
                  <div className="admin-profile-dropdown-head">
                    <div style={{fontWeight: "800", fontSize: "0.9rem"}}>{displayName}</div>
                    {displayEmail ? (<><div style={{fontSize: "0.75rem", opacity: "0.85", marginTop: "2px", wordBreak: "break-word"}}>{displayEmail}</div></>) : ''}
                  </div>
                  <div className="admin-profile-dropdown-list">
                    <button type="button" className="admin-profile-menu-item" onClick={() => { router.closeAdminProfileMenu(); router.navigateTo('profile'); }}>
                      <Icon name="user" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>User Profile</span>
                    </button>
                    <button type="button" className="admin-profile-menu-item" onClick={() => { router.closeAdminProfileMenu(); router.navigateTo('change-password'); }}>
                      <Icon name="key-round" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>Update Password</span>
                    </button>
                    <button type="button" className="admin-profile-menu-item" onClick={() => { router.closeAdminProfileMenu(); router.navigateTo('settings'); }}>
                      <Icon name="settings" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>System Settings</span>
                    </button>
                    <button type="button" className="admin-profile-menu-item admin-profile-menu-item--danger" onClick={() => { router.closeAdminProfileMenu(); router.logout(); }}>
                      <Icon name="log-out" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="admin-logout-btn"
                aria-label="Logout"
                onClick={() => { router.logout() }}
              >
                <Icon name="log-out" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                <span className="admin-logout-label">Logout</span>
              </button>
            </div>
          </div>
        </div></>);
  }

export function AdminBreadcrumb() {
    if (!router.currentView || router.currentView === 'dashboard' || router.currentView.startsWith('admin-category/')) {
      return '';
    }
    const category = adminDashboard.getCategoryForRoute(router.currentView);
    const pageTitle = String(router.getPageTitle());

    return (<div className="admin-module-breadcrumb"><div className="admin-module-breadcrumb-inner">
          <nav className="admin-breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="#/dashboard" onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}>Dashboard</a>
              </li>
              {category ? (<><li>
                  <a href={`#/admin-category/${category.id}`} onClick={event => { router.navigateTo(`admin-category/${category.id}`); event.preventDefault() }}>{String(category.title)}</a>
                </li></>) : ''}
              <li aria-current="page">{pageTitle}</li>
            </ol>
          </nav>

          <button type="button" className="admin-back-btn" onClick={() => { router.navigateTo(category ? `admin-category/${category.id}` : 'dashboard') }}>
            <Icon name="arrow-left" style={{width: "15px", height: "15px"}} aria-hidden="true" />
            <span>{category ? `Back to ${String(category.title)}` : 'Back to Dashboard'}</span>
          </button>
        </div></div>);
  }

export function StudentHeader({user, ws, unreadCount, badgeText}: HeaderProps & {ws: Workspace}) {
    const studentProfile = (studentDashboard.myStudent && !studentDashboard.profileMissing)
      ? studentDashboard.myStudent
      : null;
    const rawName = (studentProfile && studentProfile.name) || (user && (user.name || user.displayName)) || 'Student';
    const displayName = String(rawName);
    const displayEmail = String((user && user.email) || '');
    const rollOrRole = studentProfile && (studentProfile.rollNo || studentProfile.rollNumber || studentProfile.registrationNumber)
      ? String(studentProfile.rollNo || studentProfile.rollNumber || studentProfile.registrationNumber)
      : 'Student';
    const initial = String(rawName.trim().charAt(0).toUpperCase() || 'S');
    const searchPlaceholder = ws === 'lms'
      ? 'Search courses, materials or learning resources...'
      : 'Search modules, services or information...';

    return (<><div className="stu-header-inner">
          <div className="stu-header-left">
            <button
              type="button"
              className="stu-mobile-menu-btn"
              aria-label={router.mobileSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={router.mobileSidebarOpen ? 'true' : 'false'}
              aria-controls="sidebar"
              onClick={() => { router.toggleSidebar() }}
            >
              <Icon name="menu" style={{width: "20px", height: "20px"}} aria-hidden="true" />
            </button>

            <a href="#/dashboard" className="stu-brand" onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}>
              <span className="stu-brand-logo-wrap">
                <img
                  src="assets/logo/CampusOne_Emblem.png"
                  alt="CampusOne Logo"
                  className="stu-brand-logo"
                  onError={logoFallback}
                 />
              </span>
              <span className="stu-brand-text">
                <span className="stu-brand-title-row">
                  <span className="stu-brand-name">CampusOne</span>
                  <span className="stu-workspace-pill">{ws === 'lms' ? 'LMS' : 'ERP'}</span>
                </span>
                <span className="stu-brand-tagline">One Campus, One Platform</span>
                <span className="stu-brand-institution">Poornima Group of College</span>
              </span>
            </a>
          </div>

          <div className="stu-header-right">
            <div className="stu-search-wrap" role="search">
              <label htmlFor="stu-global-search-input" className="stu-sr-only">{String(searchPlaceholder)}</label>
              <Icon name="search" className="stu-search-icon" aria-hidden="true" />
              <input
                type="search"
                id="stu-global-search-input"
                className="stu-search-input"
                placeholder={String(searchPlaceholder)}
                autoComplete="off"
                aria-autocomplete="list"
                aria-controls="stu-search-results"
                onInput={event => { router.handleGlobalSearch(event.currentTarget.value); router.handleStudentSearch(event.currentTarget.value); }}
                onFocus={event => { router.handleStudentSearch(event.currentTarget.value) }}
                onKeyDown={event => { router.handleStudentSearchKeydown(event.nativeEvent) }}
               />
              <SearchResults prefix="stu" user={user} />
            </div>

            <div className="stu-header-actions">
              <div style={{position: "relative"}}>
                <button
                  type="button"
                  className="stu-icon-btn nav-icon-btn"
                  onClick={event => { router.toggleNotificationDropdown(event) }}
                  aria-label={`Notifications (${unreadCount} unread)`}
                  title="Notifications"
                >
                  <Icon name="bell" style={{width: "18px", height: "18px"}} aria-hidden="true" />
                  {unreadCount > 0 ? (<><span className="stu-notif-badge">{badgeText}</span></>) : ''}
                </button>

                <div id="pams-notif-dropdown" style={{display: router.menu.notifications ? "block" : "none", position: "absolute", right: "0", top: "50px", width: "360px", maxWidth: "90vw", background: "white", borderRadius: "14px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.04)", border: "1px solid var(--color-border)", zIndex: "1150", overflow: "hidden"}}>
                  <div style={{padding: "1rem 1.25rem", background: "var(--color-navy-dark)", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <div style={{fontWeight: "800", fontSize: "0.95rem"}}>Notifications ({unreadCount} unread)</div>
                    <a href="#/notifications" onClick={event => { router.navigateTo('notifications'); router.closeNotificationDropdown(); event.preventDefault() }} style={{color: "#60A5FA", fontSize: "0.8rem", fontWeight: "700", textDecoration: "none"}}>View All</a>
                  </div>
                  <div style={{maxHeight: "360px", overflowY: "auto", padding: "0.5rem 0"}}>
                    {<NotificationItems user={user} />}
                  </div>
                  <div style={{padding: "0.75rem", background: "#F8FAFC", borderTop: "1px solid var(--color-border)", textAlign: "center"}}>
                    <button type="button" className="btn-xs btn-primary" onClick={() => { router.navigateTo('notifications'); router.closeNotificationDropdown(); }} style={{width: "100%", justifyContent: "center", padding: "0.5rem", fontWeight: "800", borderRadius: "8px"}}>
                      Go to Notification Center
                    </button>
                  </div>
                </div>
              </div>

              <div className="stu-profile-wrap">
                <button
                  type="button"
                  id="stu-profile-btn"
                  className="stu-profile-btn"
                  aria-expanded={router.menu.profile}
                  aria-controls="stu-profile-dropdown"
                  aria-label={`Student profile menu for ${displayName}`}
                  onClick={event => { router.toggleStudentProfileMenu(event) }}
                >
                  <span className="stu-profile-avatar" aria-hidden="true">{initial}</span>
                  <span className="stu-profile-meta">
                    <span className="stu-profile-name">{displayName}</span>
                    <span className="stu-profile-role">{rollOrRole}</span>
                  </span>
                  <Icon name="chevron-down" style={{width: "15px", height: "15px", color: "#64748B"}} aria-hidden="true" />
                </button>

                <div id="stu-profile-dropdown" className="stu-profile-dropdown" hidden={!router.menu.profile}>
                  <div className="stu-profile-dropdown-head">
                    <div style={{fontWeight: "800", fontSize: "0.9rem"}}>{displayName}</div>
                    {displayEmail ? (<><div style={{fontSize: "0.74rem", opacity: "0.86", marginTop: "2px", wordBreak: "break-word"}}>{displayEmail}</div></>) : ''}
                  </div>
                  <div className="stu-profile-dropdown-list">
                    <button type="button" className="stu-profile-menu-item" onClick={() => { router.closeStudentProfileMenu(); router.navigateTo('profile'); }}>
                      <Icon name="user" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>My Profile</span>
                    </button>
                    <button type="button" className="stu-profile-menu-item" onClick={() => { router.closeStudentProfileMenu(); router.navigateTo('digital-id'); }}>
                      <Icon name="id-card" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>Digital ID</span>
                    </button>
                    <button type="button" className="stu-profile-menu-item" onClick={() => { router.closeStudentProfileMenu(); router.navigateTo('change-password'); }}>
                      <Icon name="key-round" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>Update Password</span>
                    </button>
                    <button type="button" className="stu-profile-menu-item stu-profile-menu-item--danger" onClick={() => { router.closeStudentProfileMenu(); router.logout(); }}>
                      <Icon name="log-out" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div></>);
  }

export function StaffHeader({user, unreadCount, badgeText}: HeaderProps) {
    return (<><div className="navbar-left">
              <button type="button" className="nav-icon-btn staff-menu" aria-label="Toggle navigation" onClick={() => { router.toggleSidebar() }}><Icon name="menu" aria-hidden="true" /></button>
              <div className="page-title">{router.getPageTitle()}</div>
            </div>

              <div className="navbar-right">
              <div className="search-box" role="search" style={{position: "relative"}}>
                <Icon name="search" aria-hidden="true" />
                <input
                  type="search"
                  id="staff-global-search-input"
                  className="search-input"
                  placeholder="Search modules, books, records..."
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-controls="staff-search-results"
                  onInput={event => { router.handleGlobalSearch(event.currentTarget.value) }}
                  onFocus={event => { router.handleGlobalSearch(event.currentTarget.value) }}
                  onKeyDown={event => {
                    if (event.key === 'Escape') {
                      router.closeAdminSearchResults()
                      event.currentTarget.blur()
                    }
                  }}
                />
                <SearchResults prefix="staff" user={user} />
              </div>


              <div style={{position: "relative"}}>
                <button type="button" className="nav-icon-btn" onClick={event => { router.toggleNotificationDropdown(event) }} aria-label={`Notifications (${unreadCount} unread)`} title="Notifications">
                  <Icon name="bell" />
                  {unreadCount > 0 ? (<><span style={{position: "absolute", top: "-2px", right: "-2px", background: "#EF4444", color: "white", fontSize: "0.68rem", fontWeight: "800", padding: "0.1rem 0.35rem", borderRadius: "10px", border: "2px solid white", minWidth: "18px", textAlign: "center", boxShadow: "0 2px 4px rgba(0,0,0,0.15)"}}>{badgeText}</span></>) : ''}
                </button>


                <div id="pams-notif-dropdown" style={{display: router.menu.notifications ? "block" : "none", position: "absolute", right: "0", top: "54px", width: "360px", maxWidth: "90vw", background: "white", borderRadius: "14px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.04)", border: "1px solid var(--color-border)", zIndex: "1000", overflow: "hidden", animation: "fadeIn 0.15s ease-out"}}>
                  <div style={{padding: "1rem 1.25rem", background: "var(--color-navy-dark)", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <div style={{fontWeight: "800", fontSize: "0.95rem"}}>Notifications ({unreadCount} unread)</div>
                    <a href="#" onClick={event => { router.navigateTo('notifications'); router.closeNotificationDropdown(); event.preventDefault() }} style={{color: "#60A5FA", fontSize: "0.8rem", fontWeight: "700", textDecoration: "none"}}>View All</a>
                  </div>

                  <div style={{maxHeight: "360px", overflowY: "auto", padding: "0.5rem 0"}}>
                    {<NotificationItems user={user} />}
                  </div>

                  <div style={{padding: "0.75rem", background: "#F8FAFC", borderTop: "1px solid var(--color-border)", textAlign: "center"}}>
                    <button className="btn-xs btn-primary" onClick={() => { router.navigateTo('notifications'); router.closeNotificationDropdown(); }} style={{width: "100%", justifyContent: "center", padding: "0.5rem", fontWeight: "800", borderRadius: "8px"}}>
                      Go to Notification Center
                    </button>
                  </div>
                </div>
              </div>


              <div style={{display: "flex", flexDirection: "column", alignItems: "flex-end", justifyContent: "center", marginLeft: "0.5rem"}}>
                <div style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase"}}>Academic Year 25-26</div>
                <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-navy-dark)"}}>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
              </div>
            </div></>)
}
export function NotificationItems({user}: Pick<HeaderProps,'user'>) {
    const notifs = notificationService.getNotifications(user).slice(0, 5); // latest 5
    if (notifs.length === 0) {
      return (<><div style={{padding: "1.5rem", textAlign: "center", color: "var(--color-text-muted)", fontSize: "0.85rem"}}>
          <Icon name="bell-off" style={{width: "24px", height: "24px", color: "var(--color-text-light)", marginBottom: "0.25rem"}} />
          <div>You're all caught up!</div>
        </div></>);
    }

    return notifs.map(n => {
      let priorityBadge = (<><span style={{fontSize: "0.65rem", fontWeight: "800", color: "#64748B", background: "#F1F5F9", padding: "0.1rem 0.4rem", borderRadius: "10px"}}>LOW</span></>);
      if (n.priority === 'HIGH') {
        priorityBadge = (<><span style={{fontSize: "0.65rem", fontWeight: "800", color: "#DC2626", background: "#FEF2F2", padding: "0.1rem 0.4rem", borderRadius: "10px"}}>HIGH</span></>);
      } else if (n.priority === 'MEDIUM') {
        priorityBadge = (<><span style={{fontSize: "0.65rem", fontWeight: "800", color: "#D97706", background: "#FFFBEB", padding: "0.1rem 0.4rem", borderRadius: "10px"}}>MEDIUM</span></>);
      }

      return (<div key={n.id} onClick={() => { router.handleNotificationClick(n.id, n.relatedModule || '') }} style={{padding: "0.75rem 1.25rem", borderBottom: "1px solid var(--color-border-light)", cursor: "pointer", background: !n.isRead ? '#F8FAFC' : 'white', transition: "var(--transition-fast)"}} onMouseOver={event => { event.currentTarget.style.background='#F1F5F9' }} onMouseOut={event => { event.currentTarget.style.background=!n.isRead ? '#F8FAFC' : 'white' }}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.2rem"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.4rem"}}>
              {!n.isRead ? (<><span style={{width: "7px", height: "7px", background: "#2563EB", borderRadius: "50%", display: "inline-block"}}></span></>) : ''}
              <strong style={{fontSize: "0.85rem", color: "var(--color-navy-dark)"}}>{n.title}</strong>
            </div>
            {priorityBadge}
          </div>
          <div style={{fontSize: "0.78rem", color: "var(--color-text-muted)", lineHeight: "1.4", display: "-webkit-box", WebkitLineClamp: "2", WebkitBoxOrient: "vertical", overflow: "hidden"}}>
            {n.message}
          </div>
          <div style={{fontSize: "0.7rem", color: "var(--color-text-light)", marginTop: "0.3rem"}}>
            {n.createdAt || 'Just now'}
          </div>
        </div>);
    });
  }



function buildLocalItems(prefix: 'admin' | 'stu' | 'staff', user?: Screen['user']): GlobalSearchResultItem[] {
  if (prefix === 'admin') {
    return adminDashboard.getSearchableModules().map(m => ({
      id: m.id,
      label: m.title,
      category: m.categoryTitle,
      subtitle: m.description,
      route: m.id,
      keywords: `${m.title} ${m.categoryTitle} ${m.description} ${m.id}`
    }))
  }
  if (prefix === 'stu') {
    return router.getStudentSearchCatalog().map((m, i) => ({
      id: `${m.route || 'stu'}-${i}`,
      label: m.label,
      category: m.category,
      route: m.route,
      keywords: m.keywords,
      action: () => router.chooseStudentResult(m)
    }))
  }
  const role = user ? user.role : ''
  return router.getNavigationForRole(role).map(item => ({
    id: item.id,
    label: item.label,
    category: 'Navigation',
    route: item.id,
    keywords: `${item.label} ${item.id}`
  }))
}

function SearchResults({prefix, user}: {prefix: 'admin' | 'stu' | 'staff'; user?: Screen['user']}) {
  const admin = prefix === 'admin'
  const staff = prefix === 'staff'
  const query = router.menu.search
  const [remote, setRemote] = useState<{query: string; items: GlobalSearchResultItem[]; loading: boolean}>({
    query: '',
    items: [],
    loading: false
  })
  const [activeIndex, setActiveIndex] = useState(-1)

  const localItems = query ? filterLocalSearchItems(buildLocalItems(prefix, user), query, 10) : []
  const remoteItems = (query && remote.query === query) ? remote.items : []
  const items = query ? mergeSearchResults(localItems, remoteItems, 18) : []
  const loading = Boolean(query && query.length >= 2 && remote.loading && remote.query !== query)

  useEffect(() => {
    if (!query || query.length < 2 || !user) return
    const token = nextSearchRequestToken()
    const timer = window.setTimeout(async () => {
      try {
        const res = await runRoleScopedRemoteSearch(query, {
          uid: user.uid,
          role: user.role,
          workspace: prefix === 'stu' ? (router.getStudentWorkspace ? router.getStudentWorkspace() : null) : null,
          localItems: []
        })
        if (!isLatestSearchToken(token)) return
        setRemote({ query, items: res, loading: false })
        setActiveIndex(-1)
      } catch {
        if (!isLatestSearchToken(token)) return
        setRemote({ query, items: [], loading: false })
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, prefix, user])

  useEffect(() => {
    const inputId = admin ? 'admin-module-search-input' : staff ? 'staff-global-search-input' : 'stu-global-search-input'
    const el = document.getElementById(inputId)
    if (!el || !query) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex(prev => items.length ? (prev + 1) % items.length : -1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex(prev => items.length ? (prev <= 0 ? items.length - 1 : prev - 1) : -1)
      } else if (e.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
        e.preventDefault()
        const target = items[activeIndex]
        if (el instanceof HTMLInputElement) el.value = ''
        router.closeStudentSearchResults()
        if (target.action) target.action()
        else if (target.route) router.navigateTo(target.route)
      }
    }
    el.addEventListener('keydown', onKey)
    return () => el.removeEventListener('keydown', onKey)
  }, [query, items, activeIndex, admin, staff])

  const count = items.length
  const status = loading
    ? 'Searching...'
    : count
      ? `${count} result${count === 1 ? '' : 's'} found.`
      : '0 matching items found.'

  const panelClass = staff ? 'admin-search-results' : `${prefix}-search-results`
  const itemClass = staff ? 'admin-search-item' : `${prefix}-search-item`
  const staffPanelStyle = staff ? {
    position: 'absolute' as const,
    top: 'calc(100% + 6px)',
    right: 0,
    width: '320px',
    maxWidth: '90vw',
    maxHeight: '360px',
    overflowY: 'auto' as const,
    background: 'white',
    border: '1px solid var(--color-border)',
    borderRadius: '12px',
    boxShadow: '0 16px 32px rgba(15,23,42,0.18)',
    zIndex: 1200,
    padding: '0.35rem'
  } : undefined

  const pick = (item: GlobalSearchResultItem) => {
    const inputId = admin ? 'admin-module-search-input' : staff ? 'staff-global-search-input' : 'stu-global-search-input'
    const el = document.getElementById(inputId)
    if (el instanceof HTMLInputElement) el.value = ''
    setActiveIndex(-1)
    router.closeStudentSearchResults()
    if (item.action) item.action()
    else if (item.route) router.navigateTo(item.route)
  }

  return <>
    <div
      id={prefix + '-search-results'}
      className={panelClass}
      role="listbox"
      hidden={!query}
      style={staffPanelStyle}
    >
      {query && !count && !loading ? (
        <div className={staff ? 'admin-search-empty' : `${prefix}-search-empty`} style={staff ? { padding: '0.75rem', fontSize: '0.84rem', color: 'var(--color-text-muted)', textAlign: 'center' } : undefined}>
          No matching modules or records found.
        </div>
      ) : items.map((item, index) => {
        const isActive = index === activeIndex
        const title = (
          <span className={staff ? 'admin-search-item-title' : `${prefix}-search-item-title`}>
            {item.label}
            {item.subtitle ? <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>{item.subtitle}</span> : null}
          </span>
        )
        return (
          <button
            key={`${item.category}-${item.id}-${index}`}
            type="button"
            role="option"
            aria-selected={isActive}
            className={itemClass}
            style={isActive ? { background: '#EFF6FF', outline: '2px solid #2563EB', outlineOffset: '-2px' } : (staff ? { width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 0.65rem', border: 'none', background: 'transparent', borderRadius: '8px', cursor: 'pointer', textAlign: 'left' } : undefined)}
            onClick={() => pick(item)}
          >
            {admin || staff ? <span className="admin-search-item-main">{title}</span> : title}
            <span className={admin || staff ? 'admin-search-item-cat' : `${prefix}-search-item-badge`} style={staff ? { fontSize: '0.68rem', fontWeight: 700, color: '#475569', background: '#F1F5F9', padding: '0.15rem 0.45rem', borderRadius: '999px', whiteSpace: 'nowrap' } : undefined}>
              {item.category}
            </span>
          </button>
        )
      })}
      {loading ? (
        <div style={{ padding: '0.45rem 0.65rem', fontSize: '0.74rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>Searching records...</div>
      ) : null}
    </div>
    <span id={prefix + '-search-status'} className={admin ? 'admin-sr-only' : 'stu-sr-only'} aria-live="polite">{query ? status : ''}</span>
  </>
}
