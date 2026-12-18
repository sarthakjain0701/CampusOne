/* ==========================================================================
   POORNIMA GROUP OF COLLEGE - ADMIN DASHBOARD & CATEGORY ACTION CARDS
   ========================================================================== */

const DashboardAdmin = {
  loading: true,
  error: null,
  _isFetching: false,
  _hasLoaded: false,
  students: [],
  faculty: [],
  subjects: [],
  classes: [],
  departments: [],

  CATEGORIES: [
    {
      id: 'student-management',
      title: 'Student Management',
      theme: 'sky',
      icon: 'graduation-cap',
      description: 'Manage student records, profiles, admissions, and digital ID cards.',
      modules: [
        {
          id: 'students',
          title: 'Students',
          icon: 'graduation-cap',
          description: 'View, add, edit, and bulk import student profiles and records.'
        },
        {
          id: 'digital-id',
          title: 'Digital ID Card',
          icon: 'id-card',
          description: 'View and manage institutional digital identity cards.'
        }
      ]
    },
    {
      id: 'faculty-management',
      title: 'Faculty Management',
      theme: 'lavender',
      icon: 'users',
      description: 'Manage faculty, staff accounts, and academic teaching allocations.',
      modules: [
        {
          id: 'faculty',
          title: 'Staff Management',
          icon: 'users',
          description: 'Manage faculty, lab assistant, and librarian profiles and accounts.'
        },
        {
          id: 'assignments',
          title: 'Faculty Assignment',
          icon: 'briefcase',
          description: 'Allocate subjects and classes to faculty members.'
        },
        {
          id: 'admin-leave-management',
          title: 'Leave Management',
          icon: 'calendar-minus',
          description: 'Configure leave policies, approvers, and process faculty leave applications.'
        }
      ]
    },
    {
      id: 'academic-management',
      title: 'Academic Management',
      theme: 'gold',
      icon: 'building-2',
      description: 'Organize departments, subjects, classes, sections, and timetables.',
      modules: [
        {
          id: 'departments',
          title: 'Departments',
          icon: 'building-2',
          description: 'Manage academic departments and institutional structure.'
        },
        {
          id: 'subjects',
          title: 'Subjects',
          icon: 'book-text',
          description: 'Configure curriculum subjects and course codes.'
        },
        {
          id: 'classes',
          title: 'Classes',
          icon: 'layers',
          description: 'Manage classes, semesters, and student sections.'
        },
        {
          id: 'timetable',
          title: 'Timetable',
          icon: 'calendar',
          description: 'Configure master timetables, scheduled slots, and exceptions.'
        }
      ]
    },
    {
      id: 'attendance',
      title: 'Attendance',
      theme: 'mint',
      icon: 'check-square',
      description: 'Record daily class attendance and review historical attendance logs.',
      modules: [
        {
          id: 'mark-attendance',
          title: 'Attendance',
          icon: 'check-square',
          description: 'Mark and verify daily student attendance sessions.'
        },
        {
          id: 'attendance-history',
          title: 'Attendance History',
          icon: 'history',
          description: 'Inspect historical attendance records across classes and dates.'
        }
      ]
    },
    {
      id: 'examination',
      title: 'Examination',
      theme: 'rose',
      icon: 'award',
      description: 'Oversee mid-term marks, exam results, and exam form submissions.',
      modules: [
        {
          id: 'mid-term-marks',
          title: 'Mid-Term Marks',
          icon: 'file-spreadsheet',
          description: 'Review and manage internal mid-term assessment marks.'
        },
        {
          id: 'exam-results',
          title: 'Exam Results',
          icon: 'award',
          description: 'Publish and review semester examination results.'
        },
        {
          id: 'exam-form-management',
          title: 'Exam Form Management',
          icon: 'clipboard-check',
          description: 'Manage exam registration periods and approve student exam forms.'
        }
      ]
    },
    {
      id: 'digital-learning',
      title: 'Digital Learning',
      theme: 'green',
      icon: 'book-open',
      description: 'Access and manage institutional study materials and learning resources.',
      modules: [
        {
          id: 'digital-learning',
          title: 'Digital Learning',
          icon: 'book-open',
          description: 'Browse and manage uploaded course notes, lab guides, and resources.'
        }
      ]
    },
    {
      id: 'reports-analytics',
      title: 'Reports & Analytics',
      theme: 'royal',
      icon: 'pie-chart',
      description: 'Generate attendance summaries, low-attendance lists, and analytics.',
      modules: [
        {
          id: 'reports',
          title: 'Reports & Analytics',
          icon: 'pie-chart',
          description: 'Generate filterable student, section, and attendance reports.'
        }
      ]
    },
    {
      id: 'campus-operations',
      title: 'Campus Operations',
      theme: 'coral',
      icon: 'wrench',
      description: 'Track reported laboratory issues and manage the holiday calendar.',
      modules: [
        {
          id: 'admin-lab-reports',
          title: 'Lab Problem Reports',
          icon: 'wrench',
          description: 'Review, track, and resolve laboratory problem and maintenance reports.'
        },
        {
          id: 'holiday-calendar',
          title: 'Holiday Calendar',
          icon: 'calendar-days',
          description: 'View and manage institutional holidays and academic calendar dates.'
        }
      ]
    },
    {
      id: 'system-administration',
      title: 'System Administration',
      theme: 'indigo',
      icon: 'shield',
      description: 'Manage administrator accounts, notifications, profile, and system settings.',
      modules: [
        {
          id: 'admin-management',
          title: 'Admin Management',
          icon: 'shield',
          description: 'Provision and manage administrator accounts and access status.'
        },
        {
          id: 'notifications',
          title: 'Notifications',
          icon: 'bell',
          description: 'View and manage campus-wide announcements and alerts.'
        },
        {
          id: 'settings',
          title: 'System Settings',
          icon: 'settings',
          description: 'Configure system-wide portal settings and parameters.'
        },
        {
          id: 'profile',
          title: 'User Profile',
          icon: 'user',
          description: 'View and update your administrator profile and password settings.'
        }
      ]
    }
  ],

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _getAuthorizedAdminRouteIds() {
    if (window.App && typeof window.App.getNavigationForRole === 'function') {
      return new Set(window.App.getNavigationForRole('ADMIN').map(item => item.id));
    }
    return new Set();
  },

  getAuthorizedCategories() {
    const allowedIds = this._getAuthorizedAdminRouteIds();
    return this.CATEGORIES
      .map(cat => ({
        ...cat,
        modules: cat.modules.filter(mod => allowedIds.has(mod.id))
      }))
      .filter(cat => cat.modules.length > 0);
  },

  isValidCategoryRoute(viewId) {
    if (!viewId || typeof viewId !== 'string' || !viewId.startsWith('admin-category/')) {
      return false;
    }
    const slug = viewId.slice('admin-category/'.length);
    return this.getAuthorizedCategories().some(cat => cat.id === slug);
  },

  getCategoryByRoute(viewId) {
    if (!viewId || typeof viewId !== 'string' || !viewId.startsWith('admin-category/')) {
      return null;
    }
    const slug = viewId.slice('admin-category/'.length);
    return this.getAuthorizedCategories().find(cat => cat.id === slug) || null;
  },

  getCategoryTitle(viewId) {
    const cat = this.getCategoryByRoute(viewId);
    return cat ? cat.title : 'Admin Portal';
  },

  getCategoryForRoute(routeId) {
    if (!routeId) return null;
    return this.getAuthorizedCategories().find(cat => cat.modules.some(m => m.id === routeId)) || null;
  },

  getSearchableModules() {
    const categories = this.getAuthorizedCategories();
    const items = [];
    categories.forEach(cat => {
      cat.modules.forEach(mod => {
        items.push({
          id: mod.id,
          title: mod.title,
          description: mod.description,
          icon: mod.icon,
          categoryId: cat.id,
          categoryTitle: cat.title
        });
      });
    });
    return items;
  },

  afterRender() {
    if (!this._hasLoaded && !this._isFetching) {
      this.fetchData();
    }
  },

  retryFetch() {
    this._hasLoaded = false;
    this.loading = true;
    this.error = null;
    if (window.App && window.App.currentView === 'dashboard') {
      window.App.renderCurrentView();
    }
    this.fetchData();
  },

  async fetchData() {
    if (this._isFetching) return;
    this._isFetching = true;
    this.error = null;

    try {
      if (typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
        this.students = await studentService.getStudentsFromFirestore();
      } else {
        this.students = typeof studentService !== 'undefined' ? studentService.getStudents() : [];
      }

      if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
        this.faculty = await facultyService.getFacultyFromFirestore();
      } else {
        this.faculty = typeof facultyService !== 'undefined' ? facultyService.getFaculty() : [];
      }

      if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
        this.subjects = await subjectService.getSubjectsFromFirestore();
      } else {
        this.subjects = typeof subjectService !== 'undefined' ? subjectService.getSubjects() : [];
      }

      if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
        this.classes = await classService.getClassesFromFirestore();
      } else {
        this.classes = typeof classService !== 'undefined' ? classService.getClasses() : [];
      }

      if (typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore) {
        this.departments = await departmentService.getDepartmentsFromFirestore();
      } else {
        this.departments = typeof departmentService !== 'undefined' ? departmentService.getDepartments() : [];
      }

      this.loading = false;
      this._hasLoaded = true;
    } catch (err) {
      console.error('Admin Dashboard fetch error:', err);
      this.error = err && err.message ? err.message : 'Unable to load dashboard statistics.';
      this.loading = false;
    } finally {
      this._isFetching = false;
      if (window.App && window.App.currentView === 'dashboard') {
        window.App.renderCurrentView();
      }
    }
  },

  _renderWelcomeBanner(user) {
    const adminName = this._escapeHtml(user && user.name ? user.name : 'Administrator');
    const academicYear = window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR ? window.PAMS_CONFIG.ACADEMIC_YEAR : '2025–26';
    const dateLabel = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    return `
      <section class="admin-welcome-banner" aria-labelledby="admin-welcome-heading">
        <div class="admin-welcome-copy">
          <div class="admin-welcome-eyebrow">
            <i data-lucide="award" style="width:14px; height:14px;" aria-hidden="true"></i>
            <span>CampusOne &bull; One Campus, One Platform</span>
          </div>
          <div class="admin-welcome-institution">Poornima Group of College</div>
          <h1 id="admin-welcome-heading" class="admin-welcome-title">Welcome, ${adminName}</h1>
          <p class="admin-welcome-desc">
            Manage students, faculty, academics, attendance, examinations, digital learning, and campus operations from one unified CampusOne workspace.
          </p>
        </div>

        <div class="admin-welcome-aside">
          <div class="admin-welcome-meta">
            <div class="admin-welcome-session">Academic Year ${this._escapeHtml(academicYear)}</div>
            <div class="admin-welcome-date">${this._escapeHtml(dateLabel)}</div>
          </div>
          <div class="admin-welcome-crest">
            <img src="assets/logo/CampusOne_Emblem.png" alt="CampusOne Emblem" onerror="this.src='assets/logo/poornima_logo_transparent.png'">
          </div>
        </div>
      </section>
    `;
  },

  _renderStatisticsSection(user) {
    if (this.loading) {
      return `
        <section aria-labelledby="admin-stats-heading">
          <div class="admin-section-header">
            <h2 id="admin-stats-heading" class="admin-section-title">
              <i data-lucide="bar-chart-3" style="width:19px; height:19px; color:#1E40AF;" aria-hidden="true"></i>
              <span>Institution Overview</span>
            </h2>
            <p class="admin-section-subtitle">Loading live records from database...</p>
          </div>
          <div class="admin-stats-grid" aria-busy="true" aria-label="Loading statistics">
            ${[1, 2, 3, 4, 5, 6].map(() => `<div class="admin-stat-skeleton"></div>`).join('')}
          </div>
        </section>
      `;
    }

    if (this.error) {
      return `
        <section aria-labelledby="admin-stats-heading">
          <div class="admin-section-header">
            <h2 id="admin-stats-heading" class="admin-section-title">
              <i data-lucide="bar-chart-3" style="width:19px; height:19px; color:#1E40AF;" aria-hidden="true"></i>
              <span>Institution Overview</span>
            </h2>
          </div>
          <div class="admin-error-banner" role="alert">
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <i data-lucide="alert-circle" style="width:20px; height:20px; flex-shrink:0;" aria-hidden="true"></i>
              <span><strong>Could not load statistics:</strong> ${this._escapeHtml(this.error)}</span>
            </div>
            <button type="button" class="btn-secondary" onclick="DashboardAdmin.retryFetch()">Retry</button>
          </div>
        </section>
      `;
    }

    const students = Array.isArray(this.students) ? this.students : [];
    const faculty = Array.isArray(this.faculty) ? this.faculty : [];
    const departments = Array.isArray(this.departments) ? this.departments : [];
    const classes = Array.isArray(this.classes) ? this.classes : [];
    const subjects = Array.isArray(this.subjects) ? this.subjects : [];

    const allNotifs = (typeof notificationService !== 'undefined' && user)
      ? notificationService.getNotifications(user)
      : [];
    const unreadNotifs = (typeof notificationService !== 'undefined' && user)
      ? notificationService.getUnreadCount(user)
      : 0;

    const statCards = [
      {
        label: 'Total Students',
        value: students.length,
        note: students.length === 0 ? 'No student records yet' : 'Registered records',
        icon: 'graduation-cap',
        accent: '#0284C7',
        iconBg: '#E0F2FE'
      },
      {
        label: 'Total Faculty',
        value: faculty.length,
        note: faculty.length === 0 ? 'No staff records yet' : 'Faculty & staff',
        icon: 'users',
        accent: '#6D28D9',
        iconBg: '#EDE9FE'
      },
      {
        label: 'Departments',
        value: departments.length,
        note: departments.length === 0 ? 'No departments yet' : 'Academic units',
        icon: 'building-2',
        accent: '#B45309',
        iconBg: '#FEF3C7'
      },
      {
        label: 'Active Classes',
        value: classes.length,
        note: classes.length === 0 ? 'No classes yet' : 'Configured sections',
        icon: 'layers',
        accent: '#0F766E',
        iconBg: '#CCFBF1'
      },
      {
        label: 'Total Subjects',
        value: subjects.length,
        note: subjects.length === 0 ? 'No subjects yet' : 'Curriculum subjects',
        icon: 'book-text',
        accent: '#1D4ED8',
        iconBg: '#DBEAFE'
      },
      {
        label: 'Active Notifications',
        value: unreadNotifs,
        note: allNotifs.length === 0 ? 'No notifications' : `${allNotifs.length} total alerts`,
        icon: 'bell',
        accent: '#BE123C',
        iconBg: '#FFE4E6'
      }
    ];

    return `
      <section aria-labelledby="admin-stats-heading">
        <div class="admin-section-header">
          <h2 id="admin-stats-heading" class="admin-section-title">
            <i data-lucide="bar-chart-3" style="width:19px; height:19px; color:#1E40AF;" aria-hidden="true"></i>
            <span>Institution Overview</span>
          </h2>
          <p class="admin-section-subtitle">Live counts from active institutional records</p>
        </div>
        <div class="admin-stats-grid">
          ${statCards.map(card => `
            <article class="admin-stat-card" style="--stat-accent:${card.accent}; --stat-icon-bg:${card.iconBg};">
              <div class="admin-stat-top">
                <div class="admin-stat-icon" aria-hidden="true">
                  <i data-lucide="${card.icon}" style="width:19px; height:19px;"></i>
                </div>
                <span class="admin-stat-value">${card.value}</span>
              </div>
              <div class="admin-stat-label">${this._escapeHtml(card.label)}</div>
              <div class="admin-stat-note">${this._escapeHtml(card.note)}</div>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  },

  render() {
    const user = authService.getCurrentUser();
    const categories = this.getAuthorizedCategories();

    return `
      ${this._renderWelcomeBanner(user)}
      ${this._renderStatisticsSection(user)}

      <section aria-labelledby="admin-modules-heading">
        <div class="admin-section-header">
          <h2 id="admin-modules-heading" class="admin-section-title">
            <i data-lucide="layout-grid" style="width:19px; height:19px; color:#1E40AF;" aria-hidden="true"></i>
            <span>Administration Modules</span>
          </h2>
          <p class="admin-section-subtitle">Select a category card to open its management modules</p>
        </div>

        <div class="admin-action-grid">
          ${categories.map(cat => `
            <a
              href="#/admin-category/${cat.id}"
              class="admin-action-card-link"
              onclick="App.navigateTo('admin-category/${cat.id}'); return false;"
            >
              <article class="admin-action-card admin-card--${cat.theme}">
                <div class="admin-action-card-head">
                  <div class="admin-action-icon" aria-hidden="true">
                    <i data-lucide="${cat.icon}" style="width:24px; height:24px;"></i>
                  </div>
                  <span class="admin-action-count">${cat.modules.length} ${cat.modules.length === 1 ? 'Module' : 'Modules'}</span>
                </div>
                <h3 class="admin-action-title">${this._escapeHtml(cat.title)}</h3>
                <p class="admin-action-desc">${this._escapeHtml(cat.description)}</p>
                <footer class="admin-action-footer">
                  <span>Open Module</span>
                  <i data-lucide="arrow-right" class="admin-action-arrow" aria-hidden="true"></i>
                </footer>
              </article>
            </a>
          `).join('')}
        </div>
      </section>
    `;
  },

  renderCategoryView(viewId) {
    const cat = this.getCategoryByRoute(viewId);
    if (!cat) {
      return this.render();
    }

    return `
      <div class="admin-category-view">
        <div class="admin-category-topbar">
          <nav class="admin-breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="#/dashboard" onclick="App.navigateTo('dashboard'); return false;">Dashboard</a>
              </li>
              <li aria-current="page">${this._escapeHtml(cat.title)}</li>
            </ol>
          </nav>

          <button type="button" class="admin-back-btn" onclick="App.navigateTo('dashboard')">
            <i data-lucide="arrow-left" style="width:16px; height:16px;" aria-hidden="true"></i>
            <span>Back to Dashboard</span>
          </button>
        </div>

        <section class="admin-category-hero admin-card--${cat.theme}" aria-labelledby="admin-category-heading">
          <div class="admin-category-hero-main">
            <div class="admin-category-hero-icon" aria-hidden="true">
              <i data-lucide="${cat.icon}" style="width:28px; height:28px;"></i>
            </div>
            <div>
              <h1 id="admin-category-heading" class="admin-category-hero-title">${this._escapeHtml(cat.title)}</h1>
              <p class="admin-category-hero-desc">${this._escapeHtml(cat.description)}</p>
            </div>
          </div>
          <span class="admin-action-count">${cat.modules.length} ${cat.modules.length === 1 ? 'Available Module' : 'Available Modules'}</span>
        </section>

        <section aria-label="${this._escapeHtml(cat.title)} Modules">
          <div class="admin-submodule-grid">
            ${cat.modules.map(mod => `
              <a
                href="#/${mod.id}"
                class="admin-submodule-link"
                onclick="App.navigateTo('${mod.id}'); return false;"
              >
                <article class="admin-submodule-card admin-card--${cat.theme}">
                  <div class="admin-submodule-icon" aria-hidden="true">
                    <i data-lucide="${mod.icon}" style="width:22px; height:22px;"></i>
                  </div>
                  <h2 class="admin-submodule-title">${this._escapeHtml(mod.title)}</h2>
                  <p class="admin-submodule-desc">${this._escapeHtml(mod.description)}</p>
                  <div class="admin-submodule-cta">
                    <span>Open ${this._escapeHtml(mod.title)}</span>
                    <i data-lucide="arrow-right" style="width:16px; height:16px;" aria-hidden="true"></i>
                  </div>
                </article>
              </a>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  },

  initCharts() {
    // Preserved as a safe no-op for compatibility with any external callers.
  }
};

window.DashboardAdmin = DashboardAdmin;
