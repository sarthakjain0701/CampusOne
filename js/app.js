/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - MAIN APPLICATION ROUTER
   Supports 5 roles: STUDENT, FACULTY, LAB_ASSISTANT, LIBRARIAN, ADMIN
   ========================================================================== */

const App = {
  currentView: 'dashboard',
  viewParams: {},
  mobileSidebarOpen: false,
  _isNavigatingFromHash: false,

  async init() {
    console.log("Initializing Poornima Attendance System with Centralized Auth State...");
    
    // Eagerly initialize Firebase so Auth & Firestore are ready
    if (window.FirebaseService && window.FirebaseService.init) {
      window.FirebaseService.init().catch(err => console.warn("Firebase early init:", err));
    }

    // Subscribe to centralized auth state changes
    if (window.FirebaseService && window.FirebaseService.subscribeAuthState) {
      window.FirebaseService.subscribeAuthState((user) => {
        if (!user && this.currentView !== 'login') {
          // If signed out, redirect to login
          if (authService.getCurrentUser() === null) {
            this.renderLogin();
          }
        } else if (user && this.currentView === 'login') {
          // Firebase restored session while on login screen
          this.onLoginSuccess(user);
        }
      });
    }

    // Listen to hash changes for browser Back/Forward & direct URL entry
    window.addEventListener('hashchange', () => this.handleHashChange());

    const currentUser = authService.getCurrentUser();
    if (!currentUser) {
      this.renderLogin();
    } else {
      // Route restoration on page refresh
      const requestedRoute = this.getRouteFromHash();
      if (requestedRoute && this.isRouteAllowed(requestedRoute, currentUser.role)) {
        this.currentView = requestedRoute;
      } else {
        this.currentView = currentUser.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard';
      }
      this.renderMainLayout();
      this.setHashRoute(this.currentView);
    }
  },

  getRouteFromHash() {
    const raw = window.location.hash || '';
    return raw.replace(/^#\/?/, '').trim();
  },

  setHashRoute(viewId) {
    if (viewId && window.location.hash !== `#/${viewId}`) {
      this._isNavigatingFromHash = true;
      window.location.hash = `#/${viewId}`;
      setTimeout(() => { this._isNavigatingFromHash = false; }, 50);
    }
  },

  handleHashChange() {
    if (this._isNavigatingFromHash) return;
    const targetRoute = this.getRouteFromHash();
    const user = authService.getCurrentUser();
    if (!user) {
      this.renderLogin();
      return;
    }

    if (targetRoute && targetRoute !== this.currentView) {
      if (this.isRouteAllowed(targetRoute, user.role)) {
        this.currentView = targetRoute;
        this.renderMainLayout();
      } else {
        this.navigateTo(user.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard');
      }
    }
  },

  isRouteAllowed(viewId, role) {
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
  },

  async onLoginSuccess(user) {
    const requestedRoute = this.getRouteFromHash();
    if (user.mustChangePassword) {
      this.currentView = 'change-password';
    } else if (requestedRoute && this.isRouteAllowed(requestedRoute, user.role)) {
      this.currentView = requestedRoute;
    } else {
      this.currentView = user.role === 'LIBRARIAN' ? 'library-dashboard' : 'dashboard';
    }
    this.renderMainLayout();
    this.setHashRoute(this.currentView);
  },

  logout() {
    UIService.showConfirm("Confirm Logout", "Are you sure you want to log out of CampusOne?", async () => {
      await authService.logout();
      window.location.hash = '';
      UIService.showToast("Logged out successfully.", "info");
      this.renderLogin();
    });
  },

  renderLogin() {
    document.title = 'Sign In | CampusOne — Poornima Group of College';
    const appEl = document.getElementById('app');
    appEl.innerHTML = window.LoginView.render();
    if (window.lucide) window.lucide.createIcons();
  },

  /**
   * Returns a user-friendly display name for role badges and UI text.
   */
  getRoleDisplayName(role) {
    const map = {
      'STUDENT': 'Student',
      'FACULTY': 'Faculty',
      'LAB_ASSISTANT': 'Lab Assistant',
      'LIBRARIAN': 'Librarian',
      'ADMIN': 'Admin'
    };
    return map[role] || role;
  },

  async renderMainLayout() {
    const user = authService.getCurrentUser();
    if (!user) {
      this.renderLogin();
      return;
    }

    const appEl = document.getElementById('app');
    const sidebarMenu = this.getNavigationForRole(user.role);
    const roleDisplayName = this.getRoleDisplayName(user.role);
    
    // Set data-role for CSS theming
    appEl.setAttribute('data-role', user.role);

    const unreadCount = notificationService.getUnreadCount(user);
    const badgeText = notificationService.getBadgeText(user);

    const viewHtml = await this.getViewHtml();

    if (user.role === 'ADMIN') {
      document.title = `${this.getPageTitle()} | CampusOne — Poornima Group of College`;
      appEl.innerHTML = `
        <div class="main-layout admin-shell">
          <div class="main-wrapper admin-main-wrapper">
            ${this.renderAdminHeader(user, unreadCount, badgeText)}
            ${this.renderAdminModuleBreadcrumb()}
            <main class="content-area admin-content-area" id="view-container">
              ${viewHtml}
            </main>
          </div>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      this.postRenderView();
      return;
    }

    document.title = `${this.getPageTitle()} | CampusOne — Poornima Group of College`;
    appEl.innerHTML = `
      <div class="main-layout">
        <!-- SIDEBAR DRAWER OVERLAY -->
        <div class="sidebar-overlay" id="sidebar-overlay" onclick="App.toggleSidebar()"></div>

        <!-- SIDEBAR -->
        <aside class="sidebar ${this.mobileSidebarOpen ? 'mobile-open' : ''}" id="sidebar">
          <div class="sidebar-header" style="padding: 1.25rem 1.5rem; display: flex; flex-direction: column; align-items: flex-start; gap: 0.75rem; height: auto;">
            <div style="width: 100%; display: flex; justify-content: center; margin-bottom: 0.25rem;">
              <img src="assets/logo/CampusOne_Emblem.png" alt="CampusOne Logo" style="height: 62px; width: auto; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));" onerror="this.src='assets/logo/poornima_logo_transparent.png'">
            </div>
            <div style="display: flex; flex-direction: column; align-items: center; width: 100%;">
              <span style="font-size: 1.15rem; font-weight: 800; letter-spacing: 0.5px; color: #FFF; line-height: 1.2; text-align: center;">CampusOne</span>
              <span style="font-size: 0.7rem; font-weight: 700; color: rgba(253,230,138,0.92); text-transform: uppercase; margin-top: 3px; letter-spacing: 0.4px; text-align: center;">One Campus, One Platform</span>
              <span style="font-size: 0.68rem; font-weight: 600; color: rgba(255,255,255,0.72); margin-top: 2px; text-align: center;">Poornima Group of College</span>
            </div>
            <div style="display: flex; justify-content: center; width: 100%; margin-top: 0.25rem;">
              <span class="role-badge ${user.role.toLowerCase().replace('_', '-')}">${roleDisplayName}</span>
            </div>
          </div>

          <div class="sidebar-menu">
            <div class="menu-category">Main Menu</div>
            ${sidebarMenu.map(item => `
              <a href="#/${item.id}" class="nav-item ${this.currentView === item.id ? 'active' : ''}" onclick="App.navigateTo('${item.id}'); return false;">
                ${item.icon ? `<i data-lucide="${item.icon}"></i>` : ''}
                <span>${item.label}</span>
              </a>
            `).join('')}
          </div>

          <div class="sidebar-footer" style="padding: 1rem; border-top: 1px solid rgba(255, 255, 255, 0.08); background: rgba(0,0,0,0.15); cursor: pointer;" onclick="App.navigateTo('profile')">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <div class="avatar" style="width: 38px; height: 38px;">${user.name ? user.name.charAt(0) : 'U'}</div>
              <div style="flex: 1; overflow: hidden;">
                <div style="font-size: 0.85rem; font-weight: 600; color: #FFF; white-space: nowrap; text-overflow: ellipsis;">${user.name || 'User'}</div>
                <div style="font-size: 0.7rem; color: rgba(255,255,255,0.6);">${roleDisplayName}</div>
              </div>
              <i data-lucide="log-out" style="color: #FCA5A5; width: 18px; cursor: pointer;" onclick="event.stopPropagation(); App.logout();" title="Logout"></i>
            </div>
          </div>
        </aside>

        <!-- MAIN WRAPPER -->
        <div class="main-wrapper">
          <!-- NAVBAR -->
          <header class="navbar">
            <div class="navbar-left">
              <div class="page-title">${this.getPageTitle()}</div>
            </div>

              <div class="navbar-right">
              <div class="search-box">
                <i data-lucide="search"></i>
                <input type="text" class="search-input" placeholder="Global search..." onkeyup="App.handleGlobalSearch(this.value)"/>
              </div>

              <!-- NOTIFICATION BELL WITH BADGE -->
              <div style="position:relative;">
                <button class="nav-icon-btn" onclick="App.toggleNotificationDropdown(event)" aria-label="Notifications (${unreadCount} unread)" title="Notifications">
                  <i data-lucide="bell"></i>
                  ${unreadCount > 0 ? `<span style="position:absolute; top:-2px; right:-2px; background:#EF4444; color:white; font-size:0.68rem; font-weight:800; padding:0.1rem 0.35rem; border-radius:10px; border:2px solid white; min-width:18px; text-align:center; box-shadow:0 2px 4px rgba(0,0,0,0.15);">${badgeText}</span>` : ''}
                </button>

                <!-- NOTIFICATION DROPDOWN MENU -->
                <div id="pams-notif-dropdown" style="display:none; position:absolute; right:0; top:54px; width:360px; max-width:90vw; background:white; border-radius:14px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.04); border:1px solid var(--color-border); z-index:1000; overflow:hidden; animation:fadeIn 0.15s ease-out;">
                  <div style="padding:1rem 1.25rem; background:var(--color-navy-dark); color:white; display:flex; justify-content:space-between; align-items:center;">
                    <div style="font-weight:800; font-size:0.95rem;">Notifications (${unreadCount} unread)</div>
                    <a href="#" onclick="App.navigateTo('notifications'); App.closeNotificationDropdown(); return false;" style="color:#60A5FA; font-size:0.8rem; font-weight:700; text-decoration:none;">View All</a>
                  </div>

                  <div style="max-height:360px; overflow-y:auto; padding:0.5rem 0;">
                    ${this.renderNotificationDropdownItems(user)}
                  </div>

                  <div style="padding:0.75rem; background:#F8FAFC; border-top:1px solid var(--color-border); text-align:center;">
                    <button class="btn-xs btn-primary" onclick="App.navigateTo('notifications'); App.closeNotificationDropdown();" style="width:100%; justify-content:center; padding:0.5rem; font-weight:800; border-radius:8px;">
                      Go to Notification Center
                    </button>
                  </div>
                </div>
              </div>

              <!-- Current Date / Academic Year -->
              <div style="display: flex; flex-direction: column; align-items: flex-end; justify-content: center; margin-left: 0.5rem;">
                <div style="font-size: 0.75rem; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase;">Academic Year 25-26</div>
                <div style="font-size: 0.85rem; font-weight: 600; color: var(--color-navy-dark);">${new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
              </div>
            </div>
          </header>

          <!-- VIEWPORT CONTAINER -->
          <main class="content-area" id="view-container">
            ${viewHtml}
          </main>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();
    this.postRenderView();
  },

  toggleSidebar() {
    const isMobile = window.innerWidth <= 1024;
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    
    if (isMobile) {
      this.mobileSidebarOpen = !this.mobileSidebarOpen;
      if (sidebar) {
        if (this.mobileSidebarOpen) {
          sidebar.classList.add('mobile-open');
          if (overlay) overlay.classList.add('active');
        } else {
          sidebar.classList.remove('mobile-open');
          if (overlay) overlay.classList.remove('active');
        }
      }
    } else {
      // Desktop toggle
      document.body.classList.toggle('sidebar-collapsed');
    }
  },

  navigateTo(viewId, params = {}) {
    const user = authService.getCurrentUser();
    if (!user) {
      this.renderLogin();
      return;
    }

    // Role Protection Check
    const allowedNavigation = this.getNavigationForRole(user.role);
    const isAdminCategory = user.role === 'ADMIN' && window.DashboardAdmin && window.DashboardAdmin.isValidCategoryRoute && window.DashboardAdmin.isValidCategoryRoute(viewId);
    let isAllowed = viewId === 'change-password' || isAdminCategory || allowedNavigation.some(item => item.id === viewId);

    this.closeAdminSearchResults();
    this.closeAdminProfileMenu();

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
    }

    this.mobileSidebarOpen = false;
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    
    this.setHashRoute(this.currentView);
    this.renderMainLayout();
  },

  async renderCurrentView() {
    const container = document.getElementById('view-container');
    if (container) {
      const html = await this.getViewHtml();
      container.innerHTML = html;
      if (window.lucide) window.lucide.createIcons();
      this.postRenderView();
    }
  },

  getNavigationForRole(role) {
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
  },

  getPageTitle() {
    const user = authService.getCurrentUser();
    if (this.currentView && this.currentView.startsWith('admin-category/') && window.DashboardAdmin && window.DashboardAdmin.getCategoryTitle) {
      return window.DashboardAdmin.getCategoryTitle(this.currentView);
    }
    if (this.currentView === 'dashboard') {
      return `${this.getRoleDisplayName(user.role)} Dashboard`;
    }
    const titles = {
      'mark-attendance': 'Mark Attendance',
      'attendance-history': 'Attendance History',
      'attendance-assignments': 'Faculty Attendance Assignments',
      'digital-learning': 'Digital Learning Portal',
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
  },

  getViewHtml() {
    const user = authService.getCurrentUser();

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

    // DASHBOARD ROUTING — role-specific dashboards
    if (this.currentView === 'dashboard') {
      if (user.role === 'ADMIN') return window.DashboardAdmin.render();
      if (user.role === 'FACULTY') return window.DashboardFaculty.render();
      if (user.role === 'LAB_ASSISTANT') return window.DashboardLabAssistant.render();
      if (user.role === 'LIBRARIAN') return window.DashboardLibrarian.render();
      return window.DashboardStudent.render();
    }
    
    if (this.currentView === 'library-dashboard') {
      return window.DashboardLibrarian.render();
    }

    if (user.role === 'ADMIN' && this.currentView && this.currentView.startsWith('admin-category/') && window.DashboardAdmin && window.DashboardAdmin.renderCategoryView) {
      return window.DashboardAdmin.renderCategoryView(this.currentView);
    }

    const views = {
      'mark-attendance': window.MarkAttendanceView,
      'attendance-history': window.AttendanceHistoryView,
      'attendance-assignments': window.AttendanceAssignmentsView,
      'digital-learning': (user && user.role === 'LAB_ASSISTANT') ? window.DigitalLearningLabAssistantView : window.DigitalLearningView,
      'timetable': window.TimetableView,
      'exam-results': window.ExamResultsView,
      'mid-term-marks': window.MidTermMarksView,
      'hall-ticket': window.HallTicketView,
      'holiday-calendar': window.HolidayCalendarView,
      'library': window.LibraryView,
      'exam-form': window.ExamFormView,
      'digital-id': window.DigitalIdView,
      'exam-form-management': window.ExamFormManagementView,
      'students': window.StudentsView,
      'faculty': window.FacultyView,
      'admin-management': window.AdminManagementView,
      'departments': window.DepartmentsView,
      'subjects': window.SubjectsView,
      'classes': window.ClassesView,
      'assignments': window.AssignmentsView,
      'reports': window.ReportsView,
      'notifications': window.NotificationsView,
      'profile': window.ProfileView,
      'settings': window.SettingsView,
      'change-password': window.ChangePasswordView,
      
      // Library modules
      'library-books': window.LibraryBooksView,
      'library-circulation': window.LibraryCirculationView,
      'library-members': window.LibraryMembersView,
      'library-reservations': window.LibraryReservationsView,
      'library-fines': window.LibraryFinesView,
      'library-reports': window.LibraryReportsView,
      'library-settings': window.LibrarySettingsView,

      // Lab Assistant modules
      'lab-problem-report': window.LabProblemReportView,
      'my-lab-reports': window.MyLabReportsView,
      'admin-lab-reports': window.AdminLabReportsView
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
  },

  postRenderView() {
    // Clean up real-time Firestore listeners from previous views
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

    const user = authService.getCurrentUser();
    if (this.currentView === 'dashboard') {
      if (user && user.role === 'ADMIN') {
        if (window.DashboardAdmin && window.DashboardAdmin.afterRender) window.DashboardAdmin.afterRender();
        else if (window.DashboardAdmin && window.DashboardAdmin.initCharts) window.DashboardAdmin.initCharts();
      }
      if (user && user.role === 'FACULTY') {
        if (window.DashboardFaculty.afterRender) window.DashboardFaculty.afterRender();
        if (window.DashboardFaculty.initCharts) window.DashboardFaculty.initCharts();
      }
      if (user && user.role === 'LAB_ASSISTANT') {
        if (window.DashboardLabAssistant && window.DashboardLabAssistant.afterRender) window.DashboardLabAssistant.afterRender();
      }
      if (user && user.role === 'STUDENT') {
        if (window.DashboardStudent && window.DashboardStudent.afterRender) window.DashboardStudent.afterRender();
      }
    } else if (this.currentView === 'reports') {
      if (window.ReportsView && window.ReportsView.afterRender) window.ReportsView.afterRender();
    } else if (this.currentView === 'students' && window.StudentsView && window.StudentsView.afterRender) {
      window.StudentsView.afterRender();
    } else if (this.currentView === 'faculty' && window.FacultyView && window.FacultyView.afterRender) {
      window.FacultyView.afterRender();
    } else if (this.currentView === 'admin-management' && window.AdminManagementView && window.AdminManagementView.afterRender) {
      window.AdminManagementView.afterRender();
    } else if (this.currentView === 'library' && window.LibraryView && window.LibraryView.afterRender) {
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
    } else if (this.currentView === 'mark-attendance' && window.MarkAttendanceView && window.MarkAttendanceView.afterRender) {
      window.MarkAttendanceView.afterRender();
    } else if (this.currentView === 'attendance-assignments' && window.AttendanceAssignmentsView && window.AttendanceAssignmentsView.afterRender) {
      window.AttendanceAssignmentsView.afterRender();
    } else if (this.currentView === 'attendance-history' && window.AttendanceHistoryView && window.AttendanceHistoryView.afterRender) {
      window.AttendanceHistoryView.afterRender();
    } else if (this.currentView === 'timetable' && window.TimetableView && window.TimetableView.afterRender) {
      window.TimetableView.afterRender();
    } else if (this.currentView === 'assignments' && window.AssignmentsView && window.AssignmentsView.afterRender) {
      window.AssignmentsView.afterRender();
    } else if (this.currentView === 'departments' && window.DepartmentsView && window.DepartmentsView.afterRender) {
      window.DepartmentsView.afterRender();
    } else if (this.currentView === 'subjects' && window.SubjectsView && window.SubjectsView.afterRender) {
      window.SubjectsView.afterRender();
    } else if (this.currentView === 'classes' && window.ClassesView && window.ClassesView.afterRender) {
      window.ClassesView.afterRender();
    } else if (this.currentView === 'exam-form-management' && window.ExamFormManagementView && window.ExamFormManagementView.afterRender) {
      window.ExamFormManagementView.afterRender();
    } else if (this.currentView === 'hall-ticket' && window.HallTicketView && window.HallTicketView.afterRender) {
      window.HallTicketView.afterRender();
    } else if (this.currentView === 'digital-learning') {
      if (user && user.role === 'LAB_ASSISTANT' && window.DigitalLearningLabAssistantView && window.DigitalLearningLabAssistantView.afterRender) {
        window.DigitalLearningLabAssistantView.afterRender();
      } else if (window.DigitalLearningView && window.DigitalLearningView.afterRender) {
        window.DigitalLearningView.afterRender();
      }
    } else if (this.currentView === 'notifications' && window.NotificationsView && window.NotificationsView.afterRender) {
      window.NotificationsView.afterRender();
    } else if (this.currentView === 'profile' && window.ProfileView && window.ProfileView.afterRender) {
      window.ProfileView.afterRender();
    } else if (this.currentView === 'exam-results' && window.ExamResultsView && window.ExamResultsView.afterRender) {
      window.ExamResultsView.afterRender();
    } else if (this.currentView === 'my-lab-reports' && window.MyLabReportsView && window.MyLabReportsView.afterRender) {
      window.MyLabReportsView.afterRender();
    } else if (this.currentView === 'lab-problem-report' && window.LabProblemReportView && window.LabProblemReportView.afterRender) {
      window.LabProblemReportView.afterRender();
    } else if (this.currentView === 'laboratory' && window.LaboratoryView && window.LaboratoryView.afterRender) {
      window.LaboratoryView.afterRender();
    } else if (this.currentView === 'admin-lab-reports' && window.AdminLabReportsView && window.AdminLabReportsView.afterRender) {
      window.AdminLabReportsView.afterRender();
    }
  },

  handleGlobalSearch(query) {
    if (!query) return;
    console.log("Global search query:", query);
  },

  _escapeAdminHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  renderAdminHeader(user, unreadCount, badgeText) {
    const displayName = this._escapeAdminHtml(user && user.name ? user.name : 'Administrator');
    const displayEmail = this._escapeAdminHtml(user && user.email ? user.email : '');
    const initial = this._escapeAdminHtml(user && user.name ? user.name.trim().charAt(0).toUpperCase() : 'A');
    const isHome = this.currentView === 'dashboard';

    return `
      <header class="admin-header">
        <a href="#view-container" class="admin-sr-only">Skip to main content</a>
        <div class="admin-header-inner">
          <a href="#/dashboard" class="admin-brand" onclick="App.navigateTo('dashboard'); return false;">
            <span class="admin-brand-logo-wrap">
              <img
                src="assets/logo/CampusOne_Emblem.png"
                alt="CampusOne Logo"
                class="admin-brand-logo"
                onerror="this.src='assets/logo/poornima_logo_transparent.png'"
              >
            </span>
            <span class="admin-brand-text">
              <span class="admin-brand-title-row">
                <span class="admin-brand-name">CampusOne</span>
                <span class="admin-brand-pill">Admin Portal</span>
              </span>
              <span class="admin-brand-tagline">One Campus, One Platform</span>
              <span class="admin-brand-institution">Poornima Group of College</span>
            </span>
          </a>

          <div class="admin-header-controls">
            <nav class="admin-header-nav" aria-label="Admin primary">
              <a
                href="#/dashboard"
                class="admin-home-btn"
                ${isHome ? 'aria-current="page"' : ''}
                onclick="App.navigateTo('dashboard'); return false;"
              >
                <i data-lucide="home" style="width:16px; height:16px;" aria-hidden="true"></i>
                <span>Home</span>
              </a>
            </nav>

            <div class="admin-module-search" role="search">
              <label for="admin-module-search-input" class="admin-sr-only">Search Admin modules</label>
              <i data-lucide="search" class="admin-search-icon" aria-hidden="true"></i>
              <input
                type="search"
                id="admin-module-search-input"
                class="admin-search-input"
                placeholder="Search modules..."
                autocomplete="off"
                aria-autocomplete="list"
                aria-controls="admin-search-results"
                oninput="App.handleAdminModuleSearch(this.value)"
                onfocus="App.handleAdminModuleSearch(this.value)"
                onkeydown="App.handleAdminSearchKeydown(event)"
              >
              <div id="admin-search-results" class="admin-search-results" hidden></div>
              <span id="admin-search-status" class="admin-sr-only" aria-live="polite"></span>
            </div>

            <div class="admin-header-actions">
              <div style="position:relative;">
                <button
                  type="button"
                  class="admin-icon-btn nav-icon-btn"
                  onclick="App.toggleNotificationDropdown(event)"
                  aria-label="Notifications (${unreadCount} unread)"
                >
                  <i data-lucide="bell" style="width:18px; height:18px;" aria-hidden="true"></i>
                  ${unreadCount > 0 ? `<span class="admin-notif-badge">${badgeText}</span>` : ''}
                </button>

                <div id="pams-notif-dropdown" style="display:none; position:absolute; right:0; top:50px; width:360px; max-width:90vw; background:white; border-radius:14px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.15), 0 10px 10px -5px rgba(0,0,0,0.04); border:1px solid var(--color-border); z-index:1000; overflow:hidden;">
                  <div style="padding:1rem 1.25rem; background:var(--color-navy-dark); color:white; display:flex; justify-content:space-between; align-items:center;">
                    <div style="font-weight:800; font-size:0.95rem;">Notifications (${unreadCount} unread)</div>
                    <a href="#/notifications" onclick="App.navigateTo('notifications'); App.closeNotificationDropdown(); return false;" style="color:#60A5FA; font-size:0.8rem; font-weight:700; text-decoration:none;">View All</a>
                  </div>
                  <div style="max-height:360px; overflow-y:auto; padding:0.5rem 0;">
                    ${this.renderNotificationDropdownItems(user)}
                  </div>
                  <div style="padding:0.75rem; background:#F8FAFC; border-top:1px solid var(--color-border); text-align:center;">
                    <button type="button" class="btn-xs btn-primary" onclick="App.navigateTo('notifications'); App.closeNotificationDropdown();" style="width:100%; justify-content:center; padding:0.5rem; font-weight:800; border-radius:8px;">
                      Go to Notification Center
                    </button>
                  </div>
                </div>
              </div>

              <div class="admin-profile-wrap">
                <button
                  type="button"
                  id="admin-profile-btn"
                  class="admin-profile-btn"
                  aria-expanded="false"
                  aria-controls="admin-profile-dropdown"
                  aria-label="Admin profile menu for ${displayName}"
                  onclick="App.toggleAdminProfileMenu(event)"
                >
                  <span class="admin-profile-avatar" aria-hidden="true">${initial}</span>
                  <span class="admin-profile-meta">
                    <span class="admin-profile-name">${displayName}</span>
                    <span class="admin-profile-role">Administrator</span>
                  </span>
                  <i data-lucide="chevron-down" style="width:15px; height:15px; opacity:0.85;" aria-hidden="true"></i>
                </button>

                <div id="admin-profile-dropdown" class="admin-profile-dropdown" hidden>
                  <div class="admin-profile-dropdown-head">
                    <div style="font-weight:800; font-size:0.9rem;">${displayName}</div>
                    ${displayEmail ? `<div style="font-size:0.75rem; opacity:0.85; margin-top:2px; word-break:break-word;">${displayEmail}</div>` : ''}
                  </div>
                  <div class="admin-profile-dropdown-list">
                    <button type="button" class="admin-profile-menu-item" onclick="App.closeAdminProfileMenu(); App.navigateTo('profile');">
                      <i data-lucide="user" style="width:16px; height:16px;" aria-hidden="true"></i>
                      <span>User Profile</span>
                    </button>
                    <button type="button" class="admin-profile-menu-item" onclick="App.closeAdminProfileMenu(); App.navigateTo('change-password');">
                      <i data-lucide="key-round" style="width:16px; height:16px;" aria-hidden="true"></i>
                      <span>Update Password</span>
                    </button>
                    <button type="button" class="admin-profile-menu-item" onclick="App.closeAdminProfileMenu(); App.navigateTo('settings');">
                      <i data-lucide="settings" style="width:16px; height:16px;" aria-hidden="true"></i>
                      <span>System Settings</span>
                    </button>
                    <button type="button" class="admin-profile-menu-item admin-profile-menu-item--danger" onclick="App.closeAdminProfileMenu(); App.logout();">
                      <i data-lucide="log-out" style="width:16px; height:16px;" aria-hidden="true"></i>
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                class="admin-logout-btn"
                aria-label="Logout"
                onclick="App.logout()"
              >
                <i data-lucide="log-out" style="width:16px; height:16px;" aria-hidden="true"></i>
                <span class="admin-logout-label">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>
    `;
  },

  renderAdminModuleBreadcrumb() {
    if (!this.currentView || this.currentView === 'dashboard' || this.currentView.startsWith('admin-category/')) {
      return '';
    }
    const category = window.DashboardAdmin && window.DashboardAdmin.getCategoryForRoute
      ? window.DashboardAdmin.getCategoryForRoute(this.currentView)
      : null;
    const pageTitle = this._escapeAdminHtml(this.getPageTitle());

    return `
      <div class="admin-module-breadcrumb">
        <div class="admin-module-breadcrumb-inner">
          <nav class="admin-breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="#/dashboard" onclick="App.navigateTo('dashboard'); return false;">Dashboard</a>
              </li>
              ${category ? `
                <li>
                  <a href="#/admin-category/${category.id}" onclick="App.navigateTo('admin-category/${category.id}'); return false;">${this._escapeAdminHtml(category.title)}</a>
                </li>
              ` : ''}
              <li aria-current="page">${pageTitle}</li>
            </ol>
          </nav>

          <button type="button" class="admin-back-btn" onclick="App.navigateTo('${category ? `admin-category/${category.id}` : 'dashboard'}')">
            <i data-lucide="arrow-left" style="width:15px; height:15px;" aria-hidden="true"></i>
            <span>${category ? `Back to ${this._escapeAdminHtml(category.title)}` : 'Back to Dashboard'}</span>
          </button>
        </div>
      </div>
    `;
  },

  handleAdminModuleSearch(rawQuery) {
    const resultsEl = document.getElementById('admin-search-results');
    const statusEl = document.getElementById('admin-search-status');
    if (!resultsEl || !window.DashboardAdmin || !window.DashboardAdmin.getSearchableModules) return;

    const query = (rawQuery || '').trim().toLowerCase();
    const modules = window.DashboardAdmin.getSearchableModules();

    if (!query) {
      resultsEl.replaceChildren();
      resultsEl.hidden = true;
      if (statusEl) statusEl.textContent = '';
      return;
    }

    const matches = modules.filter(mod =>
      mod.title.toLowerCase().includes(query) ||
      mod.categoryTitle.toLowerCase().includes(query) ||
      mod.description.toLowerCase().includes(query) ||
      mod.id.toLowerCase().includes(query)
    );

    if (matches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'admin-search-empty';
      empty.textContent = 'No matching Admin modules found.';
      resultsEl.replaceChildren(empty);
      resultsEl.hidden = false;
      if (statusEl) statusEl.textContent = '0 matching modules found.';
      return;
    }

    const nodes = matches.map(mod => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'admin-search-item';
      btn.addEventListener('click', () => {
        const input = document.getElementById('admin-module-search-input');
        if (input) input.value = '';
        this.closeAdminSearchResults();
        this.navigateTo(mod.id);
      });

      const left = document.createElement('span');
      left.className = 'admin-search-item-main';

      const title = document.createElement('span');
      title.className = 'admin-search-item-title';
      title.textContent = mod.title;
      left.appendChild(title);

      const catBadge = document.createElement('span');
      catBadge.className = 'admin-search-item-cat';
      catBadge.textContent = mod.categoryTitle;

      btn.append(left, catBadge);
      return btn;
    });

    resultsEl.replaceChildren(...nodes);
    resultsEl.hidden = false;
    if (statusEl) {
      statusEl.textContent = `${matches.length} ${matches.length === 1 ? 'module' : 'modules'} found.`;
    }
  },

  handleAdminSearchKeydown(e) {
    if (e.key === 'Escape') {
      this.closeAdminSearchResults();
      const input = document.getElementById('admin-module-search-input');
      if (input) input.blur();
    } else if (e.key === 'Enter') {
      const firstResult = document.querySelector('#admin-search-results .admin-search-item');
      if (firstResult) {
        e.preventDefault();
        firstResult.click();
      }
    }
  },

  closeAdminSearchResults() {
    const resultsEl = document.getElementById('admin-search-results');
    if (resultsEl) {
      resultsEl.replaceChildren();
      resultsEl.hidden = true;
    }
  },

  toggleAdminProfileMenu(e) {
    if (e) e.stopPropagation();
    const btn = document.getElementById('admin-profile-btn');
    const dropdown = document.getElementById('admin-profile-dropdown');
    if (!btn || !dropdown) return;

    const isOpening = dropdown.hidden;
    this.closeNotificationDropdown();
    this.closeAdminSearchResults();
    dropdown.hidden = !isOpening;
    btn.setAttribute('aria-expanded', isOpening ? 'true' : 'false');
  },

  closeAdminProfileMenu() {
    const btn = document.getElementById('admin-profile-btn');
    const dropdown = document.getElementById('admin-profile-dropdown');
    if (dropdown) dropdown.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  },

  toggleNotificationDropdown(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('pams-notif-dropdown');
    if (!dropdown) return;

    const isOpening = dropdown.style.display === 'none' || !dropdown.style.display;
    dropdown.style.display = isOpening ? 'block' : 'none';
  },

  closeNotificationDropdown() {
    const dropdown = document.getElementById('pams-notif-dropdown');
    if (dropdown) dropdown.style.display = 'none';
  },

  renderNotificationDropdownItems(user) {
    const notifs = notificationService.getNotifications(user).slice(0, 5); // latest 5
    if (notifs.length === 0) {
      return `
        <div style="padding:1.5rem; text-align:center; color:var(--color-text-muted); font-size:0.85rem;">
          <i data-lucide="bell-off" style="width:24px; height:24px; color:var(--color-text-light); margin-bottom:0.25rem;"></i>
          <div>You're all caught up!</div>
        </div>
      `;
    }

    return notifs.map(n => {
      let priorityBadge = `<span style="font-size:0.65rem; font-weight:800; color:#64748B; background:#F1F5F9; padding:0.1rem 0.4rem; border-radius:10px;">LOW</span>`;
      if (n.priority === 'HIGH') {
        priorityBadge = `<span style="font-size:0.65rem; font-weight:800; color:#DC2626; background:#FEF2F2; padding:0.1rem 0.4rem; border-radius:10px;">HIGH</span>`;
      } else if (n.priority === 'MEDIUM') {
        priorityBadge = `<span style="font-size:0.65rem; font-weight:800; color:#D97706; background:#FFFBEB; padding:0.1rem 0.4rem; border-radius:10px;">MEDIUM</span>`;
      }

      return `
        <div onclick="App.handleNotificationClick('${n.id}', '${n.relatedModule || ''}')" style="padding:0.75rem 1.25rem; border-bottom:1px solid var(--color-border-light); cursor:pointer; background:${!n.isRead ? '#F8FAFC' : 'white'}; transition:var(--transition-fast);" onmouseover="this.style.background='#F1F5F9'" onmouseout="this.style.background='${!n.isRead ? '#F8FAFC' : 'white'}'">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">
            <div style="display:flex; align-items:center; gap:0.4rem;">
              ${!n.isRead ? `<span style="width:7px; height:7px; background:#2563EB; border-radius:50%; display:inline-block;"></span>` : ''}
              <strong style="font-size:0.85rem; color:var(--color-navy-dark);">${n.title}</strong>
            </div>
            ${priorityBadge}
          </div>
          <div style="font-size:0.78rem; color:var(--color-text-muted); line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">
            ${n.message}
          </div>
          <div style="font-size:0.7rem; color:var(--color-text-light); margin-top:0.3rem;">
            ${n.createdAt || 'Just now'}
          </div>
        </div>
      `;
    }).join('');
  },

  handleNotificationClick(id, relatedModule) {
    notificationService.markAsRead(id);
    this.closeNotificationDropdown();
    if (relatedModule && relatedModule !== 'null' && relatedModule !== 'undefined') {
      this.navigateTo(relatedModule);
    } else {
      this.navigateTo('notifications');
    }
  }
};

document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('pams-notif-dropdown');
  const btn = e.target.closest('.nav-icon-btn');
  if (dropdown && !dropdown.contains(e.target) && !btn) {
    dropdown.style.display = 'none';
  }

  const profileWrap = e.target.closest('.admin-profile-wrap');
  if (!profileWrap && window.App && window.App.closeAdminProfileMenu) {
    window.App.closeAdminProfileMenu();
  }

  const searchWrap = e.target.closest('.admin-module-search');
  if (!searchWrap && window.App && window.App.closeAdminSearchResults) {
    window.App.closeAdminSearchResults();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && window.App) {
    window.App.closeNotificationDropdown();
    if (window.App.closeAdminProfileMenu) window.App.closeAdminProfileMenu();
    if (window.App.closeAdminSearchResults) window.App.closeAdminSearchResults();
  }
});

document.addEventListener('DOMContentLoaded', () => App.init());
window.App = App;
