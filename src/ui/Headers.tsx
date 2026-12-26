import { router, type Screen } from '../routing/router'
import { Icon, logoFallback } from './Icon'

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
              <SearchResults prefix="admin" />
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
    const category = window.DashboardAdmin && window.DashboardAdmin.getCategoryForRoute
      ? window.DashboardAdmin.getCategoryForRoute(router.currentView)
      : null;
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
    const studentProfile = (window.DashboardStudent && window.DashboardStudent.myStudent && !window.DashboardStudent.profileMissing)
      ? window.DashboardStudent.myStudent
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
              <SearchResults prefix="stu" />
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
              <button className="nav-icon-btn staff-menu" aria-label="Toggle navigation" onClick={() => { router.toggleSidebar() }}><Icon name="menu" /></button>
              <div className="page-title">{router.getPageTitle()}</div>
            </div>

              <div className="navbar-right">
              <div className="search-box">
                <Icon name="search" />
                <input type="text" className="search-input" placeholder="Global search..." onKeyUp={event => { router.handleGlobalSearch(event.currentTarget.value) }} />
              </div>


              <div style={{position: "relative"}}>
                <button className="nav-icon-btn" onClick={event => { router.toggleNotificationDropdown(event) }} aria-label={`Notifications (${unreadCount} unread)`} title="Notifications">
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



function SearchResults({prefix}: {prefix: 'admin' | 'stu'}) {
  const admin = prefix === 'admin'
  const query = router.menu.search
  const items = !query ? [] : admin
    ? window.DashboardAdmin.getSearchableModules()
        .filter(m => [m.title, m.categoryTitle, m.description, m.id].some(v => v.toLowerCase().includes(query)))
        .map(m => ({label:m.title, category:m.categoryTitle, action:() => router.navigateTo(m.id)}))
    : router.getStudentSearchCatalog()
        .filter(m => [m.label, m.category, m.keywords].some(v => v.toLowerCase().includes(query)))
        .slice(0,10).map(m => ({...m, action:() => router.chooseStudentResult(m)}))
  const count = items.length
  const noun = admin ? 'module' : 'result'
  const status = count ? `${count} ${noun}${count === 1 ? '' : 's'} found.`
    : admin ? '0 matching modules found.' : '0 matching items found.'
  return <>
    <div id={prefix+'-search-results'} className={prefix+'-search-results'} hidden={!query}>
      {query && !count ? <div className={prefix+'-search-empty'}>
        {admin ? 'No matching Admin modules found.' : 'No matching modules or courses found.'}
      </div> : items.map((item,index) => {
        const title = <span className={prefix+'-search-item-title'}>{item.label}</span>
        return <button key={item.category+item.label+index} type="button" className={prefix+'-search-item'}
          onClick={() => {
            const input = document.getElementById(admin ? 'admin-module-search-input' : 'stu-global-search-input')
            if (input instanceof HTMLInputElement) input.value = ''
            router.closeStudentSearchResults()
            item.action()
          }}>
          {admin ? <span className="admin-search-item-main">{title}</span> : title}
          <span className={admin ? 'admin-search-item-cat' : 'stu-search-item-badge'}>{item.category}</span>
        </button>
      })}
    </div>
    <span id={prefix+'-search-status'} className={prefix+'-sr-only'} aria-live="polite">{query ? status : ''}</span>
  </>
}
