import { router } from '../routing/router'
import { Icon, logoFallback } from '../ui/Icon'
import { DashboardData, useDashboard, type DashboardProps, type User } from './session'

export class AdminData extends DashboardData {
  loading = true
  error: string | null = null
  _isFetching = false
  _hasLoaded = false
  students: unknown[] = []
  faculty: unknown[] = []
  subjects: unknown[] = []
  classes: unknown[] = []
  departments: unknown[] = []

  readonly CATEGORIES = [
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
  ]
  _getAuthorizedAdminRouteIds() {
    return new Set(router.getNavigationForRole('ADMIN').map(item => item.id))
  }

  getAuthorizedCategories() {
    const allowedIds = this._getAuthorizedAdminRouteIds();
    return this.CATEGORIES
      .map(cat => ({
        ...cat,
        modules: cat.modules.filter(mod => allowedIds.has(mod.id))
      }))
      .filter(cat => cat.modules.length > 0);
  }

  isValidCategoryRoute(viewId: string) {
    if (!viewId || typeof viewId !== 'string' || !viewId.startsWith('admin-category/')) {
      return false;
    }
    const slug = viewId.slice('admin-category/'.length);
    return this.getAuthorizedCategories().some(cat => cat.id === slug);
  }

  getCategoryByRoute(viewId: string) {
    if (!viewId || typeof viewId !== 'string' || !viewId.startsWith('admin-category/')) {
      return null;
    }
    const slug = viewId.slice('admin-category/'.length);
    return this.getAuthorizedCategories().find(cat => cat.id === slug) || null;
  }

  getCategoryTitle(viewId: string) {
    const cat = this.getCategoryByRoute(viewId);
    return cat ? cat.title : 'Admin Portal';
  }

  getCategoryForRoute(routeId: string) {
    if (!routeId) return null;
    return this.getAuthorizedCategories().find(cat => cat.modules.some(m => m.id === routeId)) || null;
  }

  getSearchableModules() {
    const categories = this.getAuthorizedCategories();
    const items: Array<{id:string; title:string; description:string; icon:string; categoryId:string; categoryTitle:string}> = [];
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
  }

  load() {
    if (!this._hasLoaded && !this._isFetching) {
      this.fetchData();
    }
  }

  retryFetch() {
    this._hasLoaded = false;
    this.loading = true;
    this.error = null;
    this.refresh()
    this.fetchData();
  }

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

      if (this.retired) return
      if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
        this.faculty = await facultyService.getFacultyFromFirestore();
      } else {
        this.faculty = typeof facultyService !== 'undefined' ? facultyService.getFaculty() : [];
      }

      if (this.retired) return
      if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
        this.subjects = await subjectService.getSubjectsFromFirestore();
      } else {
        this.subjects = typeof subjectService !== 'undefined' ? subjectService.getSubjects() : [];
      }

      if (this.retired) return
      if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
        this.classes = await classService.getClassesFromFirestore();
      } else {
        this.classes = typeof classService !== 'undefined' ? classService.getClasses() : [];
      }

      if (this.retired) return
      if (typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore) {
        this.departments = await departmentService.getDepartmentsFromFirestore();
      } else {
        this.departments = typeof departmentService !== 'undefined' ? departmentService.getDepartments() : [];
      }

      this.loading = false;
      this._hasLoaded = true;
    } catch (err) {
      console.error('Admin Dashboard fetch error:', err);
      this.error = err instanceof Error && err.message ? err.message : 'Unable to load dashboard statistics.';
      this.loading = false;
    } finally {
      this._isFetching = false;
      this.refresh()
    }
  }

}

function WelcomeBanner({user}: {user:User}) {
    const adminName = String(user && user.name ? user.name : 'Administrator');
    const academicYear = window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR ? window.PAMS_CONFIG.ACADEMIC_YEAR : '2025–26';
    const dateLabel = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    return (<><section className="admin-welcome-banner" aria-labelledby="admin-welcome-heading">
        <div className="admin-welcome-copy">
          <div className="admin-welcome-eyebrow">
            <Icon name="award" style={{width: "14px", height: "14px"}} aria-hidden="true" />
            <span>CampusOne &bull; One Campus, One Platform</span>
          </div>{" "}
          <div className="admin-welcome-institution">Poornima Group of College</div>
          <h1 id="admin-welcome-heading" className="admin-welcome-title">Welcome, {adminName}</h1>
          <p className="admin-welcome-desc">
            Manage students, faculty, academics, attendance, examinations, digital learning, and campus operations from one unified CampusOne workspace.
          </p>
        </div>

        <div className="admin-welcome-aside">
          <div className="admin-welcome-meta">
            <div className="admin-welcome-session">Academic Year {String(academicYear)}</div>
            <div className="admin-welcome-date">{String(dateLabel)}</div>
          </div>
          <div className="admin-welcome-crest">
            <img src="assets/logo/CampusOne_Emblem.png" alt="CampusOne Emblem" onError={logoFallback} />
          </div>
        </div>
      </section></>);
}

function Statistics({user,data}: {user:User; data:AdminData}) {
    if (data.loading) {
      return (<><section aria-labelledby="admin-stats-heading">
          <div className="admin-section-header">
            <h2 id="admin-stats-heading" className="admin-section-title">
              <Icon name="bar-chart-3" style={{width: "19px", height: "19px", color: "#1E40AF"}} aria-hidden="true" />
              <span>Institution Overview</span>
            </h2>
            <p className="admin-section-subtitle">Loading live records from database...</p>
          </div>
          <div className="admin-stats-grid" aria-busy="true" aria-label="Loading statistics">
            {[1, 2, 3, 4, 5, 6].map(index => (<div key={index} className="admin-stat-skeleton"></div>))}
          </div>
        </section></>);
    }

    if (data.error) {
      return (<><section aria-labelledby="admin-stats-heading">
          <div className="admin-section-header">
            <h2 id="admin-stats-heading" className="admin-section-title">
              <Icon name="bar-chart-3" style={{width: "19px", height: "19px", color: "#1E40AF"}} aria-hidden="true" />
              <span>Institution Overview</span>
            </h2>
          </div>
          <div className="admin-error-banner" role="alert">
            <div style={{display: "flex", alignItems: "center", gap: "0.65rem"}}>
              <Icon name="alert-circle" style={{width: "20px", height: "20px", flexShrink: "0"}} aria-hidden="true" />
              <span><strong>Could not load statistics:</strong> {String(data.error)}</span>
            </div>
            <button type="button" className="btn-secondary" onClick={() => { data.retryFetch() }}>Retry</button>
          </div>
        </section></>);
    }

    const students = Array.isArray(data.students) ? data.students : [];
    const faculty = Array.isArray(data.faculty) ? data.faculty : [];
    const departments = Array.isArray(data.departments) ? data.departments : [];
    const classes = Array.isArray(data.classes) ? data.classes : [];
    const subjects = Array.isArray(data.subjects) ? data.subjects : [];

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

    return (<><section aria-labelledby="admin-stats-heading">
        <div className="admin-section-header">
          <h2 id="admin-stats-heading" className="admin-section-title">
            <Icon name="bar-chart-3" style={{width: "19px", height: "19px", color: "#1E40AF"}} aria-hidden="true" />
            <span>Institution Overview</span>
          </h2>
          <p className="admin-section-subtitle">Live counts from active institutional records</p>
        </div>
        <div className="admin-stats-grid">
          {statCards.map(card => (<article key={card.label} className="admin-stat-card" style={{'--stat-accent':card.accent, '--stat-icon-bg':card.iconBg} as React.CSSProperties}>
              <div className="admin-stat-top">
                <div className="admin-stat-icon" aria-hidden="true">
                  <Icon name={card.icon} style={{width: "19px", height: "19px"}} />
                </div>
                <span className="admin-stat-value">{card.value}</span>
              </div>
              <div className="admin-stat-label">{String(card.label)}</div>
              <div className="admin-stat-note">{String(card.note)}</div>
            </article>))}
        </div>
      </section></>);
}

export function AdminDashboard({screen}: DashboardProps) {
  const data = adminDashboard
  useDashboard(data,screen)
  const {user,route} = screen
  const category = data.getCategoryByRoute(route)
  if (category) return <Category cat={category} />
  const categories = data.getAuthorizedCategories();

    return (<>{<WelcomeBanner user={user} />}
      {<Statistics user={user} data={data} />}

      <section aria-labelledby="admin-modules-heading">
        <div className="admin-section-header">
          <h2 id="admin-modules-heading" className="admin-section-title">
            <Icon name="layout-grid" style={{width: "19px", height: "19px", color: "#1E40AF"}} aria-hidden="true" />
            <span>Administration Modules</span>
          </h2>
          <p className="admin-section-subtitle">Select a category card to open its management modules</p>
        </div>

        <div className="admin-action-grid">
          {categories.map(cat => (<a key={cat.id}
              href={`#/admin-category/${cat.id}`}
              className="admin-action-card-link"
              onClick={event => { router.navigateTo(`admin-category/${cat.id}`); event.preventDefault() }}
            >
              <article className={`admin-action-card admin-card--${cat.theme}`}>
                <div className="admin-action-card-head">
                  <div className="admin-action-icon" aria-hidden="true">
                    <Icon name={cat.icon} style={{width: "24px", height: "24px"}} />
                  </div>
                  <span className="admin-action-count">{cat.modules.length} {cat.modules.length === 1 ? 'Module' : 'Modules'}</span>
                </div>
                <h3 className="admin-action-title">{String(cat.title)}</h3>
                <p className="admin-action-desc">{String(cat.description)}</p>
                <footer className="admin-action-footer">
                  <span>Open Module</span>
                  <Icon name="arrow-right" className="admin-action-arrow" aria-hidden="true" />
                </footer>
              </article>
            </a>))}
        </div>
      </section></>);
}

function Category({cat}: {cat: NonNullable<ReturnType<AdminData['getCategoryByRoute']>>}) {
  return (<><div className="admin-category-view">
        <div className="admin-category-topbar">
          <nav className="admin-breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <a href="#/dashboard" onClick={event => { router.navigateTo('dashboard'); event.preventDefault() }}>Dashboard</a>
              </li>
              <li aria-current="page">{String(cat.title)}</li>
            </ol>
          </nav>

          <button type="button" className="admin-back-btn" onClick={() => { router.navigateTo('dashboard') }}>
            <Icon name="arrow-left" style={{width: "16px", height: "16px"}} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </button>
        </div>

        <section className={`admin-category-hero admin-card--${cat.theme}`} aria-labelledby="admin-category-heading">
          <div className="admin-category-hero-main">
            <div className="admin-category-hero-icon" aria-hidden="true">
              <Icon name={cat.icon} style={{width: "28px", height: "28px"}} />
            </div>
            <div>
              <h1 id="admin-category-heading" className="admin-category-hero-title">{String(cat.title)}</h1>
              <p className="admin-category-hero-desc">{String(cat.description)}</p>
            </div>
          </div>
          <span className="admin-action-count">{cat.modules.length} {cat.modules.length === 1 ? 'Available Module' : 'Available Modules'}</span>
        </section>

        <section aria-label={`${String(cat.title)} Modules`}>
          <div className="admin-submodule-grid">
            {cat.modules.map(mod => (<a key={mod.id}
                href={`#/${mod.id}`}
                className="admin-submodule-link"
                onClick={event => { router.navigateTo(mod.id); event.preventDefault() }}
              >
                <article className={`admin-submodule-card admin-card--${cat.theme}`}>
                  <div className="admin-submodule-icon" aria-hidden="true">
                    <Icon name={mod.icon} style={{width: "22px", height: "22px"}} />
                  </div>
                  <h2 className="admin-submodule-title">{String(mod.title)}</h2>
                  <p className="admin-submodule-desc">{String(mod.description)}</p>
                  <div className="admin-submodule-cta">
                    <span>Open {String(mod.title)}</span>
                    <Icon name="arrow-right" style={{width: "16px", height: "16px"}} aria-hidden="true" />
                  </div>
                </article>
              </a>))}
          </div>
        </section>
      </div></>);
}

export let adminDashboard = new AdminData()
export function resetAdminDashboard() {
  adminDashboard.retired = true
  adminDashboard = new AdminData()
}
