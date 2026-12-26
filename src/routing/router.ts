import { isErpRoute } from '../erp/routes'
import { retireDashboards } from '../dashboards/RouteContent'
import { flushSync } from 'react-dom'

type Workspace = 'erp' | 'lms'
export type Params = Record<string, unknown> & {lmsSection?: string}
type StudentWorkspace = {
  uidKey: string
  workspace: Workspace
  lastErpRoute: string
  lastLmsRoute: string
  lastLmsParams: Params
  returnToLmsFromAttendance: boolean
  prevLastErpBeforeQuickLink: string | null
}
type SearchItem = {
  label: string; category: string; keywords: string
  route?: string; workspace?: Workspace; action?: () => void
}
export type Screen = {
  user: SessionUser & Actor
  route: string
  workspace: Workspace | null
  title: string
  content: {html: string | null}
  layout: number
}

const STU_WS_STORAGE_KEY = 'campusone_student_ws_pref'
const ERP_STUDENT_ROUTES = ['attendance-history','mark-attendance','exam-results','mid-term-marks',
  'hall-ticket','exam-form','library','digital-id','holiday-calendar']
const LMS_STUDENT_ROUTES = ['digital-learning','quizzes','timetable']

// A single navigation store for React and the synchronous App.* callers.
// Each completed transition publishes one immutable screen snapshot.
export class Router {
  currentView = 'dashboard'
  viewParams: Params = {}
  mobileSidebarOpen = false
  _renderedView: string | null = null
  _attendancePushedFromLms = false
  studentWorkspaceState: StudentWorkspace | null = null
  studentSubmenus = {attendance:false, examination:true, lmsResources:true}

  private session: SessionUser | null = null
  private screen: Screen | null | undefined
  private generation = 0
  private layout = 0
  private notify = new Set<() => void>()
  private stopNotifications?: Unsubscribe
  private connected = false

  snapshot = () => this.screen
  subscribe = (update: () => void) => {
    this.notify.add(update)
    return () => { this.notify.delete(update) }
  }

  private publish(next: Screen | null) {
    if (this.screen === next) return
    this.screen = next
    // Legacy callers may inspect the committed container after awaiting a redraw.
    flushSync(() => this.notify.forEach(update => update()))
  }

  connect() {
    if (this.connected) throw new Error('Shell already mounted')
    this.connected = true
    console.log('Initializing Poornima Attendance System with Centralized Auth State...')
    const ready = FirebaseService.init()
    // Prime the existing session mirror in the original startup order. Wait
    // for the SDK observer to confirm the UID before rendering any route.
    authService.getCurrentUser()
    const unsubscribe = FirebaseService.subscribeAuthState(user => this.acceptSession(user))
    void ready.then(() => {
      if (this.connected && this.screen === undefined && !this.session)
        this.acceptSession(FirebaseService.currentUser)
    }).catch(err => console.warn('Firebase early init:', err))
    const events = new AbortController()
    const {signal} = events
    window.addEventListener('hashchange', () => this.handleHashChange(), {signal})
    document.addEventListener('click', dismiss, {signal})
    document.addEventListener('keydown', escapeMenus, {signal})
    return () => {
      this.connected = false
      this.generation++
      events.abort()
      unsubscribe()
      this.stopNotifications?.()
      this.session = null
      RealtimeSyncService.unsubscribeAll()
    }
  }

  private authorized(user: SessionUser) {
    return this.connected && user.active && this.session?.uid === user.uid &&
      FirebaseService.auth?.currentUser?.uid === user.uid
  }

  private acceptSession(user: SessionUser | null) {
    if (!user || !user.active || FirebaseService.auth?.currentUser?.uid !== user.uid) {
      this.renderLogin()
      return
    }
    if (this.session?.uid === user.uid && this.session.role === user.role &&
        this.session.mustChangePassword === user.mustChangePassword) return
    if (this.session) this.renderLogin()
    this.session = user
    let hadNotifications = notificationService.getNotifications(user).length > 0
    this.stopNotifications = notificationService.subscribeNotifications(user, list => {
      if (this.session !== user) return
      const refresh = hadNotifications || list.length > 0
      hadNotifications = list.length > 0
      if (!refresh || !this.screen || this.screen.route !== this.currentView) return
      // Only these controllers also show notification content inside the view.
      if (this.currentView === 'notifications' ||
          (this.currentView === 'dashboard' && ['ADMIN', 'STUDENT'].includes(user.role))) {
        void this.renderCurrentView()
      } else {
        this.publish({...this.screen})
      }
    })
    this.onLoginSuccess(user)
  }

  onLoginSuccess(user: SessionUser) {
    if (!this.authorized(user)) return
    const requested = this.getRouteFromHash()
    this.currentView = user.mustChangePassword ? 'change-password'
      : requested && this.isRouteAllowed(requested,user.role) ? requested
      : user.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard'
    this.setHashRoute(this.currentView)
    return this.renderMainLayout()
  }

  renderLogin() {
    this.generation++
    this.stopNotifications?.()
    this.stopNotifications = undefined
    if (this.session) {
      if (this.studentWorkspaceState) this.clearStudentWorkspaceState()
      retireDashboards()
    }
    this.session = null
    this.currentView = 'login'
    this._renderedView = null
    this.viewParams = {}
    this.mobileSidebarOpen = false
    RealtimeSyncService.unsubscribeAll()
    notificationService.clearCache()
    this.publish(null)
  }

  renderMainLayout() { return this.transition(false) }
  renderCurrentView() { return this.transition(true) }

  private async transition(contentOnly: boolean) {
    const user = this.session
    if (!user || !this.authorized(user)) return
    const route = this.currentView
    if (user.mustChangePassword && route !== 'change-password') return
    if (route !== '__access_denied_settings__' && !this.isRouteAllowed(route,user.role)) return
    const generation = ++this.generation
    const workspace = user.role === 'STUDENT' ? this.syncStudentWorkspaceForRoute(route,this.viewParams) : null
    if (workspace && !contentOnly) this._stampStudentHistoryWorkspace(route,workspace)
    const html = await this.getViewHtml()
    if (generation !== this.generation || !this.authorized(user) || this.currentView !== route) return
    const title = workspace && route === 'dashboard'
      ? workspace === 'lms' ? 'LMS Learning Dashboard' : 'ERP Dashboard'
      : this.getPageTitle()
    const layout = contentOnly && this.screen?.route === route ? this.screen.layout : ++this.layout
    if (this.screen?.layout !== layout) {
      this.toggled = {}
      this.menu = {search:'',profile:false,notifications:false}
    }
    this.publish({user,route,workspace,title,layout,content:{html}})
  }

  getRouteFromHash() {
    const raw = window.location.hash || '';
    return raw.replace(/^#\/?/, '').trim();
  }


  setHashRoute(viewId: string) {
    if (viewId && location.hash !== '#/' + viewId) location.hash = '#/' + viewId
  }

  handleHashChange() {
    // Internal writes already set currentView. Ignore their hash echo.
    const targetRoute = this.getRouteFromHash();
    const user = this.session;
    if (!user) {
      this.renderLogin();
      return;
    }

    if (!this.authorized(user)) return
    if (user.mustChangePassword && targetRoute !== 'change-password') {
      this.navigateTo('change-password')
      return
    }
    if (targetRoute && targetRoute !== this.currentView) {
      if (this.isRouteAllowed(targetRoute, user.role)) {
        this.viewParams = {};
        if (user.role === 'STUDENT') {
          const state = this.ensureStudentWorkspaceState(user);
          const histWs = (typeof window !== 'undefined' && window.history && window.history.state && window.history.state.campusOneWorkspace) || null;
          if (targetRoute === 'dashboard' && (histWs === 'lms' || state.returnToLmsFromAttendance)) {
            const prevWs = state.workspace;
            state.workspace = 'lms';
            state.lastLmsRoute = 'dashboard';
            state.lastLmsParams = {};
            if (state.prevLastErpBeforeQuickLink) {
              state.lastErpRoute = state.prevLastErpBeforeQuickLink;
            }
            state.returnToLmsFromAttendance = false;
            state.prevLastErpBeforeQuickLink = null;
            this._attendancePushedFromLms = false;
            if (prevWs !== 'lms' && window.RealtimeSyncService && window.RealtimeSyncService.cleanupWorkspaceListeners) {
              window.RealtimeSyncService.cleanupWorkspaceListeners(prevWs);
            }
            this._saveStudentWorkspaceState();
          } else if (targetRoute === 'dashboard' && histWs === 'erp') {
            const prevWs = state.workspace;
            state.workspace = 'erp';
            state.lastErpRoute = 'dashboard';
            state.returnToLmsFromAttendance = false;
            state.prevLastErpBeforeQuickLink = null;
            this._attendancePushedFromLms = false;
            if (prevWs !== 'erp' && window.RealtimeSyncService && window.RealtimeSyncService.cleanupWorkspaceListeners) {
              window.RealtimeSyncService.cleanupWorkspaceListeners(prevWs);
            }
            this._saveStudentWorkspaceState();
          } else if (targetRoute !== 'attendance-history') {
            state.returnToLmsFromAttendance = false;
            state.prevLastErpBeforeQuickLink = null;
            this._attendancePushedFromLms = false;
            this._saveStudentWorkspaceState();
          }
        }
        this.currentView = targetRoute;
        this.renderMainLayout();
      } else {
        this.navigateTo(user.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard');
      }
    }
  }

  isRouteAllowed(viewId: string, role: string) {
    if (!role) return false;

    // Globally allowed routes for authenticated users
    const globalRoutes = ['change-password', 'profile', 'notifications'];
    if (globalRoutes.includes(viewId)) return true;

    // Role-specific exceptions not in sidebar
    if (viewId === 'mark-attendance' && role === 'STUDENT') return true;

    if (role === 'ADMIN' && window.DashboardAdmin && window.DashboardAdmin.isValidCategoryRoute && window.DashboardAdmin.isValidCategoryRoute(viewId)) {
      return true;
    }

    const allowed = this.getNavigationForRole(role);
    return allowed.some(item => item.id === viewId);
  }

  logout() {
    UIService.showConfirm("Confirm Logout", "Are you sure you want to log out of CampusOne?", async () => {
      this.clearStudentWorkspaceState();
      await authService.logout();
      window.location.hash = '';
      UIService.showToast("Logged out successfully.", "info");
      this.renderLogin();
    });
  }

  getRoleDisplayName(role: string) {
    const map: Record<string,string> = {
      'STUDENT': 'Student',
      'FACULTY': 'Faculty',
      'LAB_ASSISTANT': 'Lab Assistant',
      'LIBRARIAN': 'Librarian',
      'ADMIN': 'Admin'
    };
    return map[role] || role;
  }


  menu = {search: '', profile: false, notifications: false}
  toggled: Partial<typeof this.studentSubmenus> = {}

  private refreshLayout() {
    if (this.screen) this.publish({...this.screen})
  }

  toggleSidebar() {
    if (window.innerWidth <= 1024) {
      this.mobileSidebarOpen = !this.mobileSidebarOpen
      this.refreshLayout()
    } else document.body.classList.toggle('sidebar-collapsed')
  }

  navigateTo(viewId: string, params: Params = {}) {
    const user = this.session;
    if (!user) {
      this.renderLogin();
      return;
    }

    if (!this.authorized(user)) return
    if (user.mustChangePassword) viewId = 'change-password'
    // Role Protection Check
    const allowedNavigation = this.getNavigationForRole(user.role);
    const isAdminCategory = user.role === 'ADMIN' && window.DashboardAdmin && window.DashboardAdmin.isValidCategoryRoute && window.DashboardAdmin.isValidCategoryRoute(viewId);
    const isStudentMarkAtt = user.role === 'STUDENT' && viewId === 'mark-attendance';
    const isAllowed = viewId === 'change-password' || isAdminCategory || isStudentMarkAtt || allowedNavigation.some(item => item.id === viewId);

    this.closeAdminSearchResults();
    this.closeAdminProfileMenu();
    this.closeStudentSearchResults();
    this.closeStudentProfileMenu();

    if (!isAllowed) {
      if (viewId === 'settings') {
        this.currentView = '__access_denied_settings__';
      } else {
        UIService.showToast("Access Denied: You are not authorized to access this page.", "danger");
        this.currentView = user.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard';
      }
    } else {
      this.currentView = viewId;
      this.viewParams = params;
      if (user.role === 'STUDENT') {
        this.syncStudentWorkspaceForRoute(viewId, params);
      }
    }

    this.mobileSidebarOpen = false;
    this.setHashRoute(this.currentView);
    this.renderMainLayout();
  }

  getNavigationForRole(role: string): Array<{id:string; label:string; icon?:string; roles:string[]}> {
    if (role === 'LIBRARIAN') {
      return [
        { id: 'library-dashboard', label: 'Dashboard', icon: 'layout-dashboard', roles: ['LIBRARIAN'] },
        { id: 'library-books', label: 'Books & Inventory', icon: 'book', roles: ['LIBRARIAN'] },
        { id: 'library-circulation', label: 'Circulation', icon: 'rotate-ccw', roles: ['LIBRARIAN'] },
        { id: 'library-members', label: 'Members', icon: 'users', roles: ['LIBRARIAN'] },
        { id: 'library-reservations', label: 'Reservations', icon: 'calendar-clock', roles: ['LIBRARIAN'] },
        { id: 'library-fines', label: 'Fines & Payments', icon: 'indian-rupee', roles: ['LIBRARIAN'] },
        { id: 'library-reports', label: 'Reports', icon: 'bar-chart', roles: ['LIBRARIAN'] },
        { id: 'library-settings', label: 'Settings', icon: 'settings', roles: ['LIBRARIAN'] },
        { id: 'notifications', label: 'Notifications', icon: 'bell', roles: ['LIBRARIAN'] },
        { id: 'profile', label: 'User Profile', icon: 'user', roles: ['LIBRARIAN'] },
        { id: 'digital-id', label: 'Digital ID Card', icon: 'id-card', roles: ['LIBRARIAN'] },
        { id: 'holiday-calendar', label: 'Holiday Calendar', icon: 'calendar-days', roles: ['LIBRARIAN'] }
      ];
    }

    if (role === 'LAB_ASSISTANT') {
      return [
        { id: 'dashboard', label: 'Dashboard', roles: ['LAB_ASSISTANT'] },
        { id: 'laboratory', label: 'Laboratory', roles: ['LAB_ASSISTANT'] },
        { id: 'digital-learning', label: 'Digital Learning', roles: ['LAB_ASSISTANT'] },
        { id: 'lab-problem-report', label: 'Report Problem', roles: ['LAB_ASSISTANT'] },
        { id: 'my-lab-reports', label: 'My Reports', roles: ['LAB_ASSISTANT'] },
        { id: 'notifications', label: 'Notifications', roles: ['LAB_ASSISTANT'] },
        { id: 'profile', label: 'Profile', roles: ['LAB_ASSISTANT'] }
      ];
    }

    const allItems = [
      { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'mark-attendance', label: 'Attendance', icon: 'check-square', roles: ['ADMIN', 'FACULTY'] },
      { id: 'attendance-history', label: 'Attendance History', icon: 'history', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },

      // Lab Assistant specifics
      { id: 'lab-problem-report', label: 'Report Problem', icon: 'alert-triangle', roles: ['LAB_ASSISTANT'] },
      { id: 'my-lab-reports', label: 'My Reports', icon: 'file-text', roles: ['LAB_ASSISTANT'] },
      { id: 'admin-lab-reports', label: 'Lab Problem Reports', icon: 'wrench', roles: ['ADMIN'] },

      { id: 'digital-learning', label: 'Digital Learning', icon: 'book-open', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'quizzes', label: 'Quizzes', icon: 'help-circle', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
      { id: 'leave-management', label: 'Leave Management', icon: 'calendar-minus', roles: ['FACULTY'] },
      { id: 'leave-approvals', label: 'Leave Approvals', icon: 'check-circle', roles: ['FACULTY'] },
      { id: 'admin-leave-management', label: 'Leave Management', icon: 'calendar-minus', roles: ['ADMIN'] },
      { id: 'timetable', label: 'Timetable', icon: 'calendar', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
      { id: 'exam-results', label: 'Exam Results', icon: 'award', roles: ['ADMIN', 'STUDENT'] },
      { id: 'mid-term-marks', label: 'Mid-Term Marks', icon: 'file-spreadsheet', roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
      { id: 'hall-ticket', label: 'Hall Ticket', icon: 'ticket', roles: ['STUDENT'] },
      { id: 'holiday-calendar', label: 'Holiday Calendar', icon: 'calendar-days', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'library', label: 'Library Portal', icon: 'book', roles: ['STUDENT'] },
      { id: 'exam-form', label: 'Exam Form', icon: 'file-text', roles: ['STUDENT'] },
      { id: 'digital-id', label: 'Digital ID Card', icon: 'id-card', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'exam-form-management', label: 'Exam Form Management', icon: 'check-square', roles: ['ADMIN'] },
      { id: 'students', label: 'Students', icon: 'graduation-cap', roles: ['ADMIN'] },
      { id: 'faculty', label: 'Staff Management', icon: 'users', roles: ['ADMIN'] },
      { id: 'admin-management', label: 'Admin Management', icon: 'shield', roles: ['ADMIN'] },
      { id: 'departments', label: 'Departments', icon: 'building-2', roles: ['ADMIN'] },
      { id: 'subjects', label: 'Subjects', icon: 'book-text', roles: ['ADMIN'] },
      { id: 'classes', label: 'Classes', icon: 'layers', roles: ['ADMIN'] },
      { id: 'assignments', label: 'Faculty Assignment', icon: 'briefcase', roles: ['ADMIN'] },
      { id: 'reports', label: 'Reports & Analytics', icon: 'pie-chart', roles: ['ADMIN'] },
      { id: 'notifications', label: 'Notifications', icon: 'bell', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'profile', label: 'User Profile', icon: 'user', roles: ['ADMIN', 'FACULTY', 'LAB_ASSISTANT', 'STUDENT'] },
      { id: 'settings', label: 'System Settings', icon: 'settings', roles: ['ADMIN'] }
    ];

    return allItems.filter(item => item.roles.includes(role));
  }

  getPageTitle() {
    const user = this.session!;
    if (this.currentView && this.currentView.startsWith('admin-category/') && window.DashboardAdmin && window.DashboardAdmin.getCategoryTitle) {
      return window.DashboardAdmin.getCategoryTitle(this.currentView);
    }
    if (this.currentView === 'dashboard') {
      return `${this.getRoleDisplayName(user.role)} Dashboard`;
    }
    const titles: Record<string,string> = {
      'mark-attendance': 'Mark Attendance',
      'attendance-history': 'Attendance History',
      'attendance-assignments': 'Faculty Attendance Assignments',
      'digital-learning': 'Digital Learning Portal',
      'quizzes': 'Quizzes & Assessments',
      'leave-management': 'Faculty Leave Management',
      'leave-approvals': 'Leave Approvals',
      'admin-leave-management': 'Admin Leave Management',
      'timetable': 'Semester Timetable',
      'exam-results': 'Examination Results',
      'mid-term-marks': 'Mid-Term Marks',
      'hall-ticket': 'Hall Ticket',
      'holiday-calendar': 'Holiday Calendar',
      'library': 'Library Portal',
      'exam-form': 'Examination Form',
      'digital-id': 'Digital ID Card',
      'exam-form-management': 'Exam Form Management',
      'students': 'Student Management',
      'faculty': 'Staff Management',
      'admin-management': 'Admin Management',
      'departments': 'Department Management',
      'subjects': 'Subject Management',
      'classes': 'Class Management',
      'assignments': 'Faculty Assignment',
      'reports': 'Reports & Analytics',
      'notifications': 'Notification Center',
      'profile': 'User Profile',
      'settings': 'System Settings',
      'change-password': 'Update Password',
      'library-dashboard': 'Library Dashboard',
      'library-books': 'Books & Inventory',
      'library-circulation': 'Circulation Management',
      'library-members': 'Library Members',
      'library-reservations': 'Reservations',
      'library-fines': 'Fines & Payments',
      'library-reports': 'Library Reports',
      'library-settings': 'Library Settings',

      // Laboratory Management
      'laboratory': 'Laboratory Management',

      // Lab Assistant (Problem Reporting)
      'lab-problem-report': 'Report Laboratory Problem',
      'my-lab-reports': 'My Problem Reports',
      'admin-lab-reports': 'Manage Lab Problem Reports'
    };
    return titles[this.currentView] || 'CampusOne';
  }

  getViewHtml() {
    const user = this.session!;

    // SETTINGS ACCESS DENIED — Non-Admin blocked from System Settings
    if (this.currentView === '__access_denied_settings__') {
      return `
        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:5rem 2rem; text-align:center;">
          <div style="width:72px; height:72px; border-radius:50%; background:#FEE2E2; display:flex; align-items:center; justify-content:center; margin-bottom:1.5rem; box-shadow:0 4px 12px rgba(239,68,68,0.2);">
            <i data-lucide="shield-alert" style="width:36px; height:36px; color:#DC2626;"></i>
          </div>
          <h1 style="font-size:1.8rem; font-weight:800; color:#991B1B; margin:0 0 0.75rem 0;">Access Denied</h1>
          <p style="color:#475569; font-size:1rem; max-width:440px; margin:0 auto 0.5rem auto; line-height:1.6;">
            You are not authorized to access <strong>System Settings</strong>.
          </p>
          <p style="color:#64748B; font-size:0.875rem; max-width:440px; margin:0 auto 2rem auto; line-height:1.6;">
            System Settings are restricted to <strong>Admin</strong> users only.
          </p>
          <button class="btn-primary" onclick="App.navigateTo('dashboard')" style="font-weight:700;">
            <i data-lucide="arrow-left"></i> Return to Dashboard
          </button>
        </div>
      `;
    }

    // A null payload selects the React page inside the existing guard.
    if (this.currentView === 'dashboard' || this.currentView === 'library-dashboard' ||
        this.currentView.startsWith('admin-category/') || isErpRoute(this.currentView)) {
      return null
    }

    const views: Record<string, {render(params:Params): string | Promise<string>}> = {
      'attendance-assignments': window.AttendanceAssignmentsView,
      'digital-learning': (user && user.role === 'LAB_ASSISTANT') ? window.DigitalLearningLabAssistantView : window.DigitalLearningView,
      'quizzes': window.QuizView,
      'library': window.LibraryView,

      // Library modules
      'library-books': window.LibraryBooksView,
      'library-circulation': window.LibraryCirculationView,
      'library-members': window.LibraryMembersView,
      'library-reservations': window.LibraryReservationsView,
      'library-fines': window.LibraryFinesView,
      'library-reports': window.LibraryReportsView,
      'library-settings': window.LibrarySettingsView,

    };

    const targetView = views[this.currentView];
    if (targetView) {
      return targetView.render(this.viewParams);
    }
    return `
      <div style="text-align:center; padding:4rem 2rem;">
        <div style="font-size:4rem; color:var(--color-text-light); margin-bottom:1rem;">🔍</div>
        <h2 style="font-size:1.5rem; font-weight:700; color:var(--color-navy-dark); margin-bottom:0.5rem;">Page Not Found</h2>
        <p style="color:var(--color-text-muted); margin-bottom:1.5rem;">The page you're looking for doesn't exist or has been moved.</p>
        <button class="btn-primary" onclick="App.navigateTo('dashboard')"><i data-lucide="home"></i> Return to Dashboard</button>
      </div>
    `;
  }

  postRenderView() {
    // Clean up real-time Firestore listeners from previous views / inactive workspaces
    const activeWorkspace = (this.getStudentWorkspace && typeof this.getStudentWorkspace === 'function')
      ? this.getStudentWorkspace()
      : null;
    if (window.RealtimeSyncService && window.RealtimeSyncService.cleanupInactiveViewListeners) {
      window.RealtimeSyncService.cleanupInactiveViewListeners(this.currentView, activeWorkspace);
    }
    if (this.currentView !== 'students' && window.studentService && window.studentService.stopListening) {
      window.studentService.stopListening();
    }
    if (this.currentView !== 'faculty' && window.facultyService && window.facultyService.stopListening) {
      window.facultyService.stopListening();
    }
    if (this.currentView !== 'admin-management' && window.adminService && window.adminService.stopListening) {
      window.adminService.stopListening();
    }
    if (this.currentView !== 'library-circulation' && window.LibraryService && window.LibraryService.stopListening) {
      window.LibraryService.stopListening();
    }
    if (!['my-lab-reports', 'admin-lab-reports'].includes(this.currentView) && window.LabProblemService && window.LabProblemService.stopListening) {
      window.LabProblemService.stopListening();
    }
    // These controllers redraw while loading and on completion. Run their
    // data hooks once per visit, after the usual listener cleanup above.
    const entering = this._renderedView !== this.currentView;
    this._renderedView = this.currentView;
    if (!entering && [
      'quizzes', 'leave-management', 'leave-approvals', 'admin-leave-management',
      'departments', 'classes', 'subjects', 'laboratory'
    ].includes(this.currentView)) return;

    const user = authService.getCurrentUser();
    if (this.currentView === 'library' && window.LibraryView && window.LibraryView.afterRender) {
      window.LibraryView.afterRender();
    } else if (this.currentView === 'library-books' && window.LibraryBooksView && window.LibraryBooksView.afterRender) {
      window.LibraryBooksView.afterRender();
    } else if (this.currentView === 'library-circulation' && window.LibraryCirculationView && window.LibraryCirculationView.afterRender) {
      window.LibraryCirculationView.afterRender();
    } else if (this.currentView === 'library-members' && window.LibraryMembersView && window.LibraryMembersView.afterRender) {
      window.LibraryMembersView.afterRender();
    } else if (this.currentView === 'library-reservations' && window.LibraryReservationsView && window.LibraryReservationsView.afterRender) {
      window.LibraryReservationsView.afterRender();
    } else if (this.currentView === 'library-fines' && window.LibraryFinesView && window.LibraryFinesView.afterRender) {
      window.LibraryFinesView.afterRender();
    } else if (this.currentView === 'library-reports' && window.LibraryReportsView && window.LibraryReportsView.afterRender) {
      window.LibraryReportsView.afterRender();
    } else if (this.currentView === 'library-settings' && window.LibrarySettingsView && window.LibrarySettingsView.afterRender) {
      window.LibrarySettingsView.afterRender();
    } else if (this.currentView === 'attendance-assignments' && window.AttendanceAssignmentsView && window.AttendanceAssignmentsView.afterRender) {
      window.AttendanceAssignmentsView.afterRender();
    } else if (this.currentView === 'digital-learning') {
      if (user && user.role === 'LAB_ASSISTANT' && window.DigitalLearningLabAssistantView && window.DigitalLearningLabAssistantView.afterRender) {
        window.DigitalLearningLabAssistantView.afterRender();
      } else if (window.DigitalLearningView && window.DigitalLearningView.afterRender) {
        window.DigitalLearningView.afterRender();
      }
    } else if (this.currentView === 'quizzes' && window.QuizView && window.QuizView.afterRender) {
      window.QuizView.afterRender();
    }
  }

  handleGlobalSearch(query: string) {
    if (!query) return;
    console.log("Global search query:", query);
  }


  private updateMenu(changes: Partial<typeof this.menu>) {
    if (Object.entries(changes).every(([key,value]) => this.menu[key as keyof typeof this.menu] === value)) return
    Object.assign(this.menu,changes)
    this.refreshLayout()
  }

  handleAdminModuleSearch(query:string) { this.updateMenu({search:query.trim().toLowerCase()}) }
  handleStudentSearch(query:string) { this.handleAdminModuleSearch(query) }
  closeAdminSearchResults() { this.updateMenu({search:''}) }
  closeStudentSearchResults() { this.closeAdminSearchResults() }
  toggleAdminProfileMenu(e: Pick<MouseEvent,'stopPropagation'>) {
    e.stopPropagation()
    this.updateMenu({profile:!this.menu.profile,notifications:false,search:''})
  }
  toggleStudentProfileMenu(e: Pick<MouseEvent,'stopPropagation'>) { this.toggleAdminProfileMenu(e) }
  closeAdminProfileMenu() { this.updateMenu({profile:false}) }
  closeStudentProfileMenu() { this.closeAdminProfileMenu() }
  toggleNotificationDropdown(e: Pick<MouseEvent,'stopPropagation'>) {
    e.stopPropagation()
    this.updateMenu({notifications:!this.menu.notifications})
  }
  closeNotificationDropdown() { this.updateMenu({notifications:false}) }

  chooseStudentResult(item: SearchItem) {
        if (item.action) {
          item.action();
        } else if (item.route) {
          if (item.route === 'dashboard' && item.workspace) {
            const st = this.ensureStudentWorkspaceState(authService.getCurrentUser());
            st.workspace = item.workspace;
            this._saveStudentWorkspaceState();
          }
          this.navigateTo(item.route);
        }

  }
  handleAdminSearchKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      this.closeAdminSearchResults();
      const input = document.getElementById('admin-module-search-input');
      if (input) input.blur();
    } else if (e.key === 'Enter') {
      const firstResult = document.querySelector<HTMLElement>('#admin-search-results .admin-search-item');
      if (firstResult) {
        e.preventDefault();
        firstResult.click();
      }
    }
  }

  handleStudentSearchKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      this.closeStudentSearchResults();
      const input = document.getElementById('stu-global-search-input');
      if (input) input.blur();
    } else if (e.key === 'Enter') {
      const firstResult = document.querySelector<HTMLElement>('#stu-search-results .stu-search-item');
      if (firstResult) {
        e.preventDefault();
        firstResult.click();
      }
    }
  }

  _getStudentUidKey(user: Actor | null) {
    if (!user) return 'guest';
    if (user.uid || user.id) return String(user.uid || user.id);
    // Non-reversible hash fallback so email is never stored in sessionStorage
    const raw = String(user.email || 'student').toLowerCase().trim();
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      hash ^= raw.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `stu_${(hash >>> 0).toString(16)}`;
  }

  ensureStudentWorkspaceState(user: Actor | null) {
    const uidKey = this._getStudentUidKey(user);
    if (this.studentWorkspaceState && this.studentWorkspaceState.uidKey === uidKey) {
      return this.studentWorkspaceState;
    }

    let restored: StudentWorkspace | null = null;
    try {
      const raw = window.sessionStorage.getItem(STU_WS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.uidKey === uidKey && (parsed.workspace === 'erp' || parsed.workspace === 'lms')) {
          restored = {
            uidKey,
            workspace: parsed.workspace,
            lastErpRoute: ERP_STUDENT_ROUTES.includes(parsed.lastErpRoute) || parsed.lastErpRoute === 'dashboard' ? parsed.lastErpRoute : 'dashboard',
            lastLmsRoute: LMS_STUDENT_ROUTES.includes(parsed.lastLmsRoute) || parsed.lastLmsRoute === 'dashboard' ? parsed.lastLmsRoute : 'dashboard',
            lastLmsParams: (parsed.lastLmsParams && typeof parsed.lastLmsParams === 'object') ? parsed.lastLmsParams : {},
            returnToLmsFromAttendance: Boolean(parsed.returnToLmsFromAttendance),
            prevLastErpBeforeQuickLink: parsed.prevLastErpBeforeQuickLink || null
          };
        }
      }
    } catch (e) {
      restored = null;
    }

    if (!restored) {
      window.QuizView?.resetSessionState();
    if (window.DashboardStudent && window.DashboardStudent.resetSessionState) {
        window.DashboardStudent.resetSessionState();
      }
      restored = {
        uidKey,
        workspace: 'erp',
        lastErpRoute: 'dashboard',
        lastLmsRoute: 'dashboard',
        lastLmsParams: {},
        returnToLmsFromAttendance: false,
        prevLastErpBeforeQuickLink: null
      };
    }

    this.studentWorkspaceState = restored;
    this._saveStudentWorkspaceState();
    return this.studentWorkspaceState;
  }

  _saveStudentWorkspaceState() {
    if (!this.studentWorkspaceState) return;
    try {
      window.sessionStorage.setItem(STU_WS_STORAGE_KEY, JSON.stringify(this.studentWorkspaceState));
    } catch (e) {
      // Non-critical if storage is unavailable
    }
  }

  _stampStudentHistoryWorkspace(viewId: string, ws: Workspace) {
    if (typeof window !== 'undefined' && window.history && typeof window.history.replaceState === 'function') {
      try {
        const curState = (window.history.state && typeof window.history.state === 'object') ? window.history.state : {};
        window.history.replaceState(
          { ...curState, campusOneView: viewId, campusOneWorkspace: ws },
          '',
          `#/${viewId}`
        );
      } catch (_) {}
    }
  }

  getStudentWorkspace() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT') return 'erp';
    return this.ensureStudentWorkspaceState(user).workspace;
  }

  isAttendanceOpenedFromLms() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT' || this.currentView !== 'attendance-history') return false;
    const state = this.ensureStudentWorkspaceState(user);
    return Boolean((this.viewParams && this.viewParams.fromLmsDashboard) || state.returnToLmsFromAttendance);
  }

  openAttendanceFromLms(event: MouseEvent | null = null) {
    if (event && (event.metaKey || event.ctrlKey || event.shiftKey || (typeof event.button === 'number' && event.button !== 0))) {
      return true;
    }
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT') {
      this.navigateTo('attendance-history');
      return false;
    }

    const state = this.ensureStudentWorkspaceState(user);
    this._stampStudentHistoryWorkspace('dashboard', 'lms');
    state.prevLastErpBeforeQuickLink = state.lastErpRoute || 'dashboard';
    state.returnToLmsFromAttendance = true;
    this._attendancePushedFromLms = true;
    this._saveStudentWorkspaceState();

    this.navigateTo('attendance-history', { fromLmsDashboard: true });
    return false;
  }

  returnFromAttendanceToLms() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT') {
      this.navigateTo('dashboard');
      return;
    }
    if (this._attendancePushedFromLms && typeof window !== 'undefined' && window.history && typeof window.history.back === 'function' && window.history.length > 1) {
      window.history.back();
      return;
    }
    const state = this.ensureStudentWorkspaceState(user);
    if (state.prevLastErpBeforeQuickLink) {
      state.lastErpRoute = state.prevLastErpBeforeQuickLink;
    }
    state.returnToLmsFromAttendance = false;
    state.prevLastErpBeforeQuickLink = null;
    this._attendancePushedFromLms = false;
    this._saveStudentWorkspaceState();
    this.openStudentLmsSection('dashboard');
  }

  syncStudentWorkspaceForRoute(viewId: string, params: Params = {}) {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    const state = this.ensureStudentWorkspaceState(user);
    const previousWs = state.workspace;

    if (ERP_STUDENT_ROUTES.includes(viewId)) {
      state.workspace = 'erp';
      if (viewId === 'attendance-history' && ((params && params.fromLmsDashboard) || state.returnToLmsFromAttendance)) {
        state.returnToLmsFromAttendance = true;
      } else {
        state.lastErpRoute = viewId;
        state.returnToLmsFromAttendance = false;
        state.prevLastErpBeforeQuickLink = null;
        this._attendancePushedFromLms = false;
      }
      if (viewId === 'attendance-history' || viewId === 'mark-attendance') {
        this.studentSubmenus.attendance = true;
      }
      if (['hall-ticket', 'exam-results', 'mid-term-marks', 'exam-form'].includes(viewId)) {
        this.studentSubmenus.examination = true;
      }
    } else if (LMS_STUDENT_ROUTES.includes(viewId)) {
      state.workspace = 'lms';
      state.lastLmsRoute = viewId;
      state.lastLmsParams = (viewId === 'digital-learning' && params && typeof params === 'object') ? { ...params } : {};
      state.returnToLmsFromAttendance = false;
      state.prevLastErpBeforeQuickLink = null;
      this._attendancePushedFromLms = false;
    } else if (viewId === 'dashboard') {
      state.returnToLmsFromAttendance = false;
      state.prevLastErpBeforeQuickLink = null;
      this._attendancePushedFromLms = false;
      if (state.workspace === 'lms') {
        state.lastLmsRoute = 'dashboard';
        state.lastLmsParams = {};
      } else {
        state.workspace = 'erp';
        state.lastErpRoute = 'dashboard';
      }
    }
    // SHARED_STUDENT_ROUTES ('notifications', 'profile', 'change-password') keep state.workspace intact

    if (previousWs !== state.workspace && window.RealtimeSyncService && window.RealtimeSyncService.cleanupWorkspaceListeners) {
      window.RealtimeSyncService.cleanupWorkspaceListeners(previousWs);
    }

    this._saveStudentWorkspaceState();
    return state.workspace;
  }

  switchStudentWorkspace(targetWs: Workspace) {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT') return;
    if (targetWs !== 'erp' && targetWs !== 'lms') return;

    const state = this.ensureStudentWorkspaceState(user);
    const previousWs = state.workspace;
    if (previousWs !== targetWs && window.RealtimeSyncService && window.RealtimeSyncService.cleanupWorkspaceListeners) {
      window.RealtimeSyncService.cleanupWorkspaceListeners(previousWs);
    }
    state.returnToLmsFromAttendance = false;
    state.prevLastErpBeforeQuickLink = null;
    this._attendancePushedFromLms = false;

    if (this.currentView === 'dashboard') {
      if (state.workspace === 'erp') state.lastErpRoute = 'dashboard';
      else {
        state.lastLmsRoute = 'dashboard';
        state.lastLmsParams = {};
      }
    } else if (ERP_STUDENT_ROUTES.includes(this.currentView)) {
      state.lastErpRoute = this.currentView;
    } else if (LMS_STUDENT_ROUTES.includes(this.currentView)) {
      state.lastLmsRoute = this.currentView;
      state.lastLmsParams = (this.currentView === 'digital-learning' && this.viewParams && typeof this.viewParams === 'object') ? { ...this.viewParams } : {};
    }

    state.workspace = targetWs;
    this._saveStudentWorkspaceState();



    const destRoute = targetWs === 'lms' ? (state.lastLmsRoute || 'dashboard') : (state.lastErpRoute || 'dashboard');
    const destParams = (targetWs === 'lms' && destRoute === 'digital-learning') ? (state.lastLmsParams || {}) : {};
    this.navigateTo(destRoute, destParams);
  }

  openStudentLmsSection(section: string, extraParams: Params = {}) {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || user.role !== 'STUDENT') return;
    const state = this.ensureStudentWorkspaceState(user);
    const previousWs = state.workspace;
    if (previousWs !== 'lms' && window.RealtimeSyncService && window.RealtimeSyncService.cleanupWorkspaceListeners) {
      window.RealtimeSyncService.cleanupWorkspaceListeners(previousWs);
    }
    state.workspace = 'lms';
    state.returnToLmsFromAttendance = false;
    state.prevLastErpBeforeQuickLink = null;
    this._attendancePushedFromLms = false;

    if (['materials', 'assignments', 'lab', 'videos'].includes(section)) {
      this.studentSubmenus.lmsResources = true;
    }

    if (section === 'dashboard') {
      state.lastLmsRoute = 'dashboard';
      state.lastLmsParams = {};
      this._saveStudentWorkspaceState();
      this.navigateTo('dashboard');
      return;
    }

    const params = {
      tab: section === 'lab' ? 'LAB' : 'FACULTY',
      lmsSection: section,
      clearSubject: !extraParams.subjectId,
      ...extraParams
    };
    state.lastLmsRoute = 'digital-learning';
    state.lastLmsParams = params;
    this._saveStudentWorkspaceState();
    this.navigateTo('digital-learning', params);
  }

  clearStudentWorkspaceState() {
    try {
      window.sessionStorage.removeItem(STU_WS_STORAGE_KEY);
    } catch (e) {
      // Ignore storage errors
    }
    this.studentWorkspaceState = null;
    this._attendancePushedFromLms = false;
    this.studentSubmenus = { attendance: false, examination: true, lmsResources: true };
    window.QuizView?.resetSessionState();
    if (window.DashboardStudent && window.DashboardStudent.resetSessionState) {
      window.DashboardStudent.resetSessionState();
    }
  }

  toggleStudentSubmenu(key: keyof Router["studentSubmenus"]) {
    if (!Object.hasOwn(this.studentSubmenus, key)) return;
    const next = !this.studentSubmenus[key];
    this.studentSubmenus[key] = next;
    this.toggled[key] = true
    this.refreshLayout()
  }

  getStudentSearchCatalog() {
    const items: SearchItem[] = [
      { label: 'ERP Dashboard', category: 'ERP', route: 'dashboard', workspace: 'erp', keywords: 'dashboard home attendance library overview' },
      { label: 'Attendance History', category: 'ERP · Attendance', route: 'attendance-history', workspace: 'erp', keywords: 'attendance percentage present absent' },
      { label: 'Timetable', category: 'LMS · Schedule', route: 'timetable', workspace: 'lms', keywords: 'timetable schedule classes weekly slots lms' },
      { label: 'Attendance Record (ERP)', category: 'LMS · Quick Link', action: () => this.openAttendanceFromLms(), keywords: 'attendance record lms quick link erp' },
      { label: 'Hall Ticket', category: 'ERP · Examination', route: 'hall-ticket', workspace: 'erp', keywords: 'admit card exam schedule print' },
      { label: 'Examination Results', category: 'ERP · Examination', route: 'exam-results', workspace: 'erp', keywords: 'marks grade cgpa sgpa result' },
      { label: 'Mid-Term Marks', category: 'ERP · Examination', route: 'mid-term-marks', workspace: 'erp', keywords: 'midterm internal assessment' },
      { label: 'Exam Forms', category: 'ERP · Examination', route: 'exam-form', workspace: 'erp', keywords: 'registration exam form' },
      { label: 'Library Portal', category: 'ERP · Library', route: 'library', workspace: 'erp', keywords: 'books issued overdue fine reserve' },
      { label: 'Digital ID', category: 'ERP · Identity', route: 'digital-id', workspace: 'erp', keywords: 'id card qr identity' },
      { label: 'Holiday Calendar', category: 'ERP · Calendar', route: 'holiday-calendar', workspace: 'erp', keywords: 'holidays events academic calendar' },
      { label: 'Learning Dashboard', category: 'LMS', action: () => this.openStudentLmsSection('dashboard'), keywords: 'lms learning home courses' },
      { label: 'My Courses', category: 'LMS · Courses', action: () => this.openStudentLmsSection('courses'), keywords: 'subjects courses syllabus' },
      { label: 'Study Materials & Books', category: 'LMS · Materials', action: () => this.openStudentLmsSection('materials'), keywords: 'notes books tutes pdf materials' },
      { label: 'Assignments', category: 'LMS · Coursework', action: () => this.openStudentLmsSection('assignments'), keywords: 'assignments homework tasks' },
      { label: 'Lab Resources', category: 'LMS · Labs', action: () => this.openStudentLmsSection('lab'), keywords: 'practical manuals lab guides safety' },
      { label: 'Video Lectures', category: 'LMS · Videos', action: () => this.openStudentLmsSection('videos'), keywords: 'video lectures recordings classes' },
      { label: 'Quizzes & Assessments', category: 'LMS · Assessments', action: () => this.openStudentLmsSection('quizzes'), keywords: 'quizzes assessments tests deadlines' },
      { label: 'Notifications', category: 'Account', route: 'notifications', keywords: 'alerts updates notices' },
      { label: 'My Profile', category: 'Account', route: 'profile', keywords: 'account profile details' }
    ];

    // Append already-loaded courses & resources in memory (no extra Firestore reads)
    const courses = (window.DashboardStudent && window.DashboardStudent.lmsCourses && window.DashboardStudent.lmsCourses.length > 0)
      ? window.DashboardStudent.lmsCourses
      : ((window.DigitalLearningView && window.DigitalLearningView.subjects) || []);
    courses.slice(0, 20).forEach(sub => {
      if (!sub || !sub.id) return;
      items.push({
        label: `${sub.name || 'Course'} (${sub.code || ''})`,
        category: 'LMS · Course',
        action: () => this.openStudentLmsSection('courses', { subjectId: sub.id }),
        keywords: `${sub.name || ''} ${sub.code || ''} subject course`
      });
    });

    const resources = (window.DashboardStudent && window.DashboardStudent.lmsResources && window.DashboardStudent.lmsResources.length > 0)
      ? window.DashboardStudent.lmsResources
      : ((window.DigitalLearningView && window.DigitalLearningView.allResources) || []);
    resources.slice(0, 25).forEach(res => {
      if (!res || !res.id || res.status !== 'ACTIVE') return;
      items.push({
        label: res.title || res.fileName || 'Learning Resource',
        category: `LMS · ${res.resourceType || 'Material'}`,
        action: () => {
          this.openStudentLmsSection(res.resourceType === 'ASSIGNMENT' ? 'assignments' : 'materials');
        },
        keywords: `${res.title || ''} ${res.fileName || ''} ${res.resourceType || ''}`
      });
    });

    return items;
  }

  handleNotificationClick(id: string, relatedModule: string) {
    notificationService.markAsRead(id);
    this.closeNotificationDropdown();
    const user = authService.getCurrentUser();
    if (relatedModule && relatedModule !== 'null' && relatedModule !== 'undefined' && user && this.isRouteAllowed(relatedModule, user.role)) {
      this.navigateTo(relatedModule);
    } else {
      this.navigateTo('notifications');
    }
  }


}

export const router = new Router()

function dismiss(e: MouseEvent) {
  if (!(e.target instanceof Element)) return
  if (!e.target.closest('#pams-notif-dropdown,.nav-icon-btn')) router.closeNotificationDropdown()
  if (!e.target.closest('.admin-profile-wrap,.stu-profile-wrap')) router.closeAdminProfileMenu()
  if (!e.target.closest('.admin-module-search,.stu-search-wrap')) router.closeAdminSearchResults()
}

function escapeMenus(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    router.closeNotificationDropdown()
    router.closeAdminProfileMenu()
    router.closeAdminSearchResults()
  }
}
