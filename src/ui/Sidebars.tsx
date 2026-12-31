import { learning } from '../modules/DigitalLearningView'
import { router, type Screen } from '../routing/router'
import { Icon, logoFallback } from './Icon'

type HeaderProps = {user: Screen['user']; unreadCount: number; badgeText: string}
type Workspace = NonNullable<Screen['workspace']>

export function StaffSidebar({user}: Pick<HeaderProps,'user'>) {
    const sidebarMenu = router.getNavigationForRole(user.role)
    const roleDisplayName = router.getRoleDisplayName(user.role)
    return (<><div className="sidebar-header" style={{padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem", height: "auto"}}>
            <div style={{width: "100%", display: "flex", justifyContent: "center", marginBottom: "0.25rem"}}>
              <img src="assets/logo/CampusOne_Emblem.png" alt="CampusOne Logo" style={{height: "62px", width: "auto", objectFit: "contain", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.2))"}} onError={logoFallback} />
            </div>
            <div style={{display: "flex", flexDirection: "column", alignItems: "center", width: "100%"}}>
              <span style={{fontSize: "1.15rem", fontWeight: "800", letterSpacing: "0.5px", color: "#FFF", lineHeight: "1.2", textAlign: "center"}}>CampusOne</span>
              <span style={{fontSize: "0.7rem", fontWeight: "700", color: "rgba(253,230,138,0.92)", textTransform: "uppercase", marginTop: "3px", letterSpacing: "0.4px", textAlign: "center"}}>One Campus, One Platform</span>
              <span style={{fontSize: "0.68rem", fontWeight: "600", color: "rgba(255,255,255,0.72)", marginTop: "2px", textAlign: "center"}}>Poornima Group of College</span>
            </div>
            <div style={{display: "flex", justifyContent: "center", width: "100%", marginTop: "0.25rem"}}>
              <span className={`role-badge ${user.role.toLowerCase().replace('_', '-')}`}>{roleDisplayName}</span>
            </div>
          </div>

          <nav className="sidebar-menu" aria-label="Main navigation">
            <div className="menu-category">Main Menu</div>
            {sidebarMenu.map(item => (<a key={item.id} href={`#/${item.id}`} className={`nav-item ${router.currentView === item.id ? 'active' : ''}`} aria-current={router.currentView === item.id ? 'page' : undefined} onClick={event => { router.navigateTo(item.id); event.preventDefault() }}>
                {item.icon ? (<><Icon name={item.icon} aria-hidden="true" /></>) : ''}
                <span>{item.label}</span>
              </a>))}
          </nav>

          <div className="sidebar-footer" style={{padding: "0.75rem 0.85rem", borderTop: "1px solid rgba(255, 255, 255, 0.12)", background: "rgba(0,0,0,0.16)"}}>
            <div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
              <button type="button" className="staff-sidebar-footer-btn" onClick={() => { router.navigateTo('profile') }} aria-label={`Open profile for ${user.name || 'User'}`}>
                <div className="avatar" style={{width: "36px", height: "36px", flexShrink: 0}}>{user.name ? user.name.charAt(0) : 'U'}</div>
                <div style={{flex: "1", minWidth: 0, overflow: "hidden"}}>
                  <div style={{fontSize: "0.85rem", fontWeight: "600", color: "#FFF", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>{user.name || 'User'}</div>
                  <div style={{fontSize: "0.72rem", color: "rgba(255,255,255,0.82)"}}>{roleDisplayName}</div>
                </div>
              </button>
              <button type="button" className="staff-logout-btn" aria-label="Logout" title="Logout" onClick={event => { event.stopPropagation(); router.logout(); }}>
                <Icon name="log-out" style={{color: "inherit", width: "18px", height: "18px"}} aria-hidden="true" />
              </button>
            </div>
          </div></>)
  }

export function StudentSidebar({ws,unreadCount,badgeText}: Omit<HeaderProps,'user'> & {ws: Workspace}) {
    const isErp = ws !== 'lms';
    const cur = router.currentView;
    const isAttendanceRoute = cur === 'attendance-history' || cur === 'mark-attendance';
    const isExamRoute = ['hall-ticket', 'exam-results', 'mid-term-marks', 'exam-form'].includes(cur);
    const lmsSec = (router.viewParams && router.viewParams.lmsSection)
      || (learning.activeTab === 'LAB' ? 'lab' : (learning.lmsSection))
      || 'courses';

    const examExpanded = router.toggled.examination ? router.studentSubmenus.examination : router.studentSubmenus.examination || isExamRoute
    const erpNav = (<><nav aria-label="Campus Services ERP">
        <div className="stu-nav-group-label">Campus Services — ERP</div>
        <ul className="stu-nav-list">
          <li>
            <a href="#/dashboard" className="stu-nav-link" aria-current={cur === 'dashboard' ? 'page' : undefined} onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}>
              <Icon name="layout-dashboard" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Dashboard</span>
            </a>
          </li>
          <li>
            <a href="#/attendance-history" className="stu-nav-link" aria-current={isAttendanceRoute ? 'page' : undefined} onClick={event => { router.navigateTo('attendance-history'); event.preventDefault() }}>
              <Icon name="check-square" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Attendance</span>
            </a>
          </li>
          <li>
            <button
              type="button"
              id="stu-trigger-examination"
              className="stu-nav-trigger"
              aria-expanded={examExpanded ? 'true' : 'false'}
              aria-controls="stu-sub-examination"
              onClick={() => { router.toggleStudentSubmenu('examination') }}
            >
              <Icon name="award" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Examination</span>
              <Icon name="chevron-down" className="stu-nav-trigger-chevron" aria-hidden="true" />
            </button>
            <ul id="stu-sub-examination" className="stu-subnav-list" hidden={!(examExpanded)}>
              <li>
                <a href="#/hall-ticket" className="stu-subnav-link" aria-current={cur === 'hall-ticket' ? 'page' : undefined} onClick={event => { router.navigateTo('hall-ticket'); event.preventDefault() }}>
                  <span>Hall Ticket</span>
                </a>
              </li>
              <li>
                <a href="#/exam-results" className="stu-subnav-link" aria-current={cur === 'exam-results' ? 'page' : undefined} onClick={event => { router.navigateTo('exam-results'); event.preventDefault() }}>
                  <span>Examination Results</span>
                </a>
              </li>
              <li>
                <a href="#/mid-term-marks" className="stu-subnav-link" aria-current={cur === 'mid-term-marks' ? 'page' : undefined} onClick={event => { router.navigateTo('mid-term-marks'); event.preventDefault() }}>
                  <span>Mid-Term Marks</span>
                </a>
              </li>
              <li>
                <a href="#/exam-form" className="stu-subnav-link" aria-current={cur === 'exam-form' ? 'page' : undefined} onClick={event => { router.navigateTo('exam-form'); event.preventDefault() }}>
                  <span>Exam Forms</span>
                </a>
              </li>
            </ul>
          </li>
          <li>
            <div className="stu-nav-unavailable" aria-disabled="true" title="Fee module is not yet configured in the backend">
              <Icon name="wallet" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Fees</span>
              <span className="stu-nav-soon-pill">Unavailable</span>
            </div>
          </li>
          <li>
            <a href="#/library" className="stu-nav-link" aria-current={cur === 'library' ? 'page' : undefined} onClick={event => { router.navigateTo('library'); event.preventDefault() }}>
              <Icon name="book" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Library</span>
            </a>
          </li>
          <li>
            <a href="#/digital-id" className="stu-nav-link" aria-current={cur === 'digital-id' ? 'page' : undefined} onClick={event => { router.navigateTo('digital-id'); event.preventDefault() }}>
              <Icon name="id-card" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Digital ID</span>
            </a>
          </li>
          <li>
            <a href="#/holiday-calendar" className="stu-nav-link" aria-current={cur === 'holiday-calendar' ? 'page' : undefined} onClick={event => { router.navigateTo('holiday-calendar'); event.preventDefault() }}>
              <Icon name="calendar-days" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Holiday Calendar</span>
            </a>
          </li>
        </ul>

        {<StudentAccountNav cur={cur} unreadCount={unreadCount} badgeText={badgeText} />}
      </nav></>);

    const isLmsSubRoute = cur === 'digital-learning' && ['materials', 'assignments', 'lab', 'videos'].includes(lmsSec);
    const lmsSubExpanded = router.toggled.lmsResources ? router.studentSubmenus.lmsResources : Boolean(router.studentSubmenus.lmsResources || isLmsSubRoute);

    const lmsNav = (<><nav aria-label="Learning Space LMS">
        <div className="stu-nav-group-label">Learning Space — LMS</div>
        <ul className="stu-nav-list">
          <li>
            <a href="#/dashboard" className="stu-nav-link" aria-current={cur === 'dashboard' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('dashboard'); event.preventDefault() }}>
              <Icon name="graduation-cap" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Learning Dashboard</span>
            </a>
          </li>
          <li>
            <a href="#/digital-learning" className="stu-nav-link" aria-current={cur === 'digital-learning' && lmsSec === 'courses' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('courses'); event.preventDefault() }}>
              <Icon name="book-open" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>My Courses</span>
            </a>
          </li>
          <li>
            <button
              type="button"
              id="stu-trigger-lmsResources"
              className={`stu-nav-trigger ${isLmsSubRoute ? 'stu-nav-trigger--active' : ''}`}
              aria-expanded={lmsSubExpanded ? 'true' : 'false'}
              aria-controls="stu-sub-lmsResources"
              onClick={() => { router.toggleStudentSubmenu('lmsResources') }}
            >
              <Icon name="folder-open" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Study Resources</span>
              <Icon name="chevron-down" className="stu-nav-trigger-chevron" aria-hidden="true" />
            </button>
            <ul id="stu-sub-lmsResources" className="stu-subnav-list" hidden={!(lmsSubExpanded)}>
              <li>
                <a href="#/digital-learning" className="stu-subnav-link" aria-current={cur === 'digital-learning' && lmsSec === 'materials' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('materials'); event.preventDefault() }}>
                  <span>Books &amp; Notes</span>
                </a>
              </li>
              <li>
                <a href="#/digital-learning" className="stu-subnav-link" aria-current={cur === 'digital-learning' && lmsSec === 'assignments' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('assignments'); event.preventDefault() }}>
                  <span>Assignments</span>
                </a>
              </li>
              <li>
                <a href="#/digital-learning" className="stu-subnav-link" aria-current={cur === 'digital-learning' && lmsSec === 'lab' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('lab'); event.preventDefault() }}>
                  <span>Lab Resources</span>
                </a>
              </li>
              <li>
                <a href="#/digital-learning" className="stu-subnav-link" aria-current={cur === 'digital-learning' && lmsSec === 'videos' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('videos'); event.preventDefault() }}>
                  <span>Video Lectures</span>
                </a>
              </li>
            </ul>
          </li>
          <li>
            <a href="#/digital-learning" className="stu-nav-link" aria-current={cur === 'digital-learning' && lmsSec === 'quizzes' ? 'page' : undefined} onClick={event => { router.openStudentLmsSection('quizzes'); event.preventDefault() }}>
              <Icon name="help-circle" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Quizzes &amp; Assessments</span>
            </a>
          </li>
          <li>
            <a href="#/timetable" className="stu-nav-link" aria-current={cur === 'timetable' ? 'page' : undefined} onClick={event => { router.navigateTo('timetable'); event.preventDefault() }}>
              <Icon name="calendar" style={{width: "18px", height: "18px"}} aria-hidden="true" />
              <span>Timetable</span>
            </a>
          </li>
        </ul>

        {<StudentAccountNav cur={cur} unreadCount={unreadCount} badgeText={badgeText} />}
      </nav></>);

    return (<><div className="stu-sidebar-top">
          <div className="stu-portal-heading">
            <span>Student Portal</span>
            <span className="stu-portal-heading-line" aria-hidden="true"></span>
          </div>
          <div className="stu-ws-switcher" role="group" aria-label="Student workspace switcher">
            <button
              type="button"
              className="stu-ws-btn stu-ws-btn--erp"
              aria-pressed={isErp ? 'true' : 'false'}
              onClick={() => { router.switchStudentWorkspace('erp') }}
            >
              <Icon name="landmark" style={{width: "15px", height: "15px"}} aria-hidden="true" />
              <span>ERP</span>
              <span className="stu-ws-dot" aria-hidden="true"></span>
            </button>
            <button
              type="button"
              className="stu-ws-btn stu-ws-btn--lms"
              aria-pressed={!isErp ? 'true' : 'false'}
              onClick={() => { router.switchStudentWorkspace('lms') }}
            >
              <Icon name="book-open" style={{width: "15px", height: "15px"}} aria-hidden="true" />
              <span>LMS</span>
              <span className="stu-ws-dot" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div className="stu-sidebar-scroll">
          {isErp ? erpNav : lmsNav}
        </div>

        <svg className="stu-sidebar-wave" viewBox="0 0 256 78" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,48 C58,14 128,74 196,38 C222,24 242,26 256,34 L256,78 L0,78 Z" fill="rgba(255,255,255,0.22)"></path>
          <path d="M0,60 C72,30 148,80 256,48 L256,78 L0,78 Z" fill="rgba(212,175,55,0.24)"></path>
        </svg></>);
  }

export function StudentAccountNav({cur, unreadCount, badgeText}: Omit<HeaderProps,'user'> & {cur: string}) {
    return (<><div className="stu-nav-group-label stu-nav-group-label--account">Account</div>
      <ul className="stu-nav-list">
        <li>
          <a href="#/notifications" className="stu-nav-link" aria-current={cur === 'notifications' ? 'page' : undefined} onClick={event => { router.navigateTo('notifications'); event.preventDefault() }}>
            <Icon name="bell" style={{width: "18px", height: "18px"}} aria-hidden="true" />
            <span>Notifications</span>
            {unreadCount > 0 ? (<><span className="stu-nav-count">{badgeText}</span></>) : ''}
          </a>
        </li>
        <li>
          <a href="#/profile" className="stu-nav-link" aria-current={cur === 'profile' ? 'page' : undefined} onClick={event => { router.navigateTo('profile'); event.preventDefault() }}>
            <Icon name="user" style={{width: "18px", height: "18px"}} aria-hidden="true" />
            <span>My Profile</span>
          </a>
        </li>
        <li>
          <button type="button" className="stu-nav-link stu-nav-logout" onClick={() => { router.logout() }}>
            <Icon name="log-out" style={{width: "18px", height: "18px"}} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </li>
      </ul></>);
  }
