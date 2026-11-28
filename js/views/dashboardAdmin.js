/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM - ADMIN DASHBOARD (SERVICE CONNECTED)
   ========================================================================== */

const DashboardAdmin = {
  
  loading: true,
  students: [],
  faculty: [],
  subjects: [],
  classes: [],
  departments: [],

  pending: null,
  loadFailed: false,

  afterRender() {
    if (this.loading && !this.pending) {
      this.pending = this.fetchData().finally(() => {
        this.pending = null;
        const stats = document.getElementById('admin-stats');
        if (stats) {
          stats.innerHTML = this.renderStats();
          if (window.lucide) window.lucide.createIcons({ root: stats });
        }
      });
    }
  },

  async fetchData() {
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

    } catch (err) {
      console.error(err);
      this.loadFailed = true;
    } finally {
      this.loading = false;
    }
  },

  categories: [
    { id: 'category-students', label: 'Student Management', icon: 'graduation-cap', description: 'Manage student records and digital identity cards.', routes: ['students', 'digital-id'] },
    { id: 'category-faculty', label: 'Faculty Management', icon: 'users', description: 'Maintain staff profiles and teaching assignments.', routes: ['faculty', 'assignments'] },
    { id: 'category-academics', label: 'Academic Management', icon: 'landmark', description: 'Organize departments, subjects, classes and timetables.', routes: ['departments', 'subjects', 'classes', 'timetable'] },
    { id: 'category-attendance', label: 'Attendance', icon: 'calendar-check', description: 'Record attendance and review past sessions.', routes: ['mark-attendance', 'attendance-history'] },
    { id: 'category-exams', label: 'Examination', icon: 'clipboard-list', description: 'Manage exam forms, mid-term marks and results.', routes: ['exam-form-management', 'mid-term-marks', 'exam-results'] },
    { id: 'category-labs', label: 'Laboratory Management', icon: 'flask-conical', description: 'Review reported laboratory issues.', routes: ['admin-lab-reports'] },
    { id: 'category-learning', label: 'Digital Learning', icon: 'book-open', description: 'Browse and manage digital learning resources.', routes: ['digital-learning'] },
    { id: 'category-reports', label: 'Reports & Analytics', icon: 'chart-column', description: 'Explore institutional reports and attendance analytics.', routes: ['reports'] },
    { id: 'category-campus', label: 'Campus Operations', icon: 'calendar-days', description: 'Review holidays across the campus calendar.', routes: ['holiday-calendar'] },
    { id: 'category-system', label: 'System Administration', icon: 'settings', description: 'Manage administrators, notifications and portal settings.', routes: ['admin-management', 'notifications', 'profile', 'settings'] }
  ],

  availableCategories(modules) {
    return this.categories.filter(category => modules.some(item => category.routes.includes(item.id)));
  },

  link(item, content = item.label, className = '') {
    return `<a href="#/${item.id}" class="${className}" onclick="App.navigateTo('${item.id}'); return false;">${content}</a>`;
  },

  renderHeader(notificationControl, navigation) {
    const modules = navigation.filter(item => !item.routes);
    return `<header class="admin-header">
      <div class="admin-brand"><img src="assets/logo/poornima_logo_transparent.png" alt="">
        <div><strong>Poornima Group of College</strong><span>College ERP Admin Portal</span></div></div>
      ${this.link({ id: 'dashboard', label: 'Home' }, '<i data-lucide="house"></i>Home', 'admin-home')}
      <div class="admin-search">
        <input type="search" aria-label="Search modules" placeholder="Search modules…" oninput="DashboardAdmin.filterModules(this)">
        <nav hidden aria-label="Module results">${modules.map(item => this.link(item)).join('')}<span hidden>No matching modules</span></nav>
      </div>
      <div class="admin-tools">${notificationControl}
        <details class="admin-profile"><summary>Admin ▾</summary><div>
          ${this.link({ id: 'profile', label: 'User Profile' })}<button onclick="App.logout()">Log out</button>
        </div></details>
      </div>
    </header>`;
  },

  filterModules(input) {
    const results = input.nextElementSibling;
    const query = input.value.trim().toLowerCase();
    results.hidden = !query;
    let matches = 0;
    for (const link of results.querySelectorAll('a')) {
      link.hidden = !link.textContent.toLowerCase().includes(query);
      if (!link.hidden) matches++;
    }
    results.lastElementChild.hidden = matches > 0;
  },

  renderStats() {
    if (this.loading) return '<p role="status">Loading campus statistics…</p>';
    if (this.loadFailed) return '<p role="status">Campus statistics could not be loaded.</p>';
    return [
      ['Students', this.students, 'graduation-cap'], ['Faculty', this.faculty, 'users'],
      ['Departments', this.departments, 'building-2'], ['Classes', this.classes, 'layers']
    ].map(([label, records, icon]) => `<div class="admin-stat"><i data-lucide="${icon}"></i>
      <div><strong>${(records || []).length}</strong><span>${label}</span></div></div>`).join('');
  },

  render() {
    const name = document.createElement('span');
    name.textContent = authService.getCurrentUser()?.name || 'Administrator';
    const navigation = App.getNavigationForRole('ADMIN');
    return `<section class="admin-banner"><span>Poornima Group of College</span>
      <h1>Welcome, ${name.innerHTML}</h1><p>Manage your people, academic programs and campus operations.</p></section>
      <section id="admin-stats" aria-label="Campus statistics" aria-live="polite">${this.renderStats()}</section>
      <h2 class="admin-heading">Campus modules</h2>
      <nav class="admin-grid" aria-label="Module categories">${navigation.filter(item => item.routes).map(category =>
        this.link(category, `<i class="admin-symbol" data-lucide="${category.icon}"></i>
          <h3>${category.label}</h3><p>${category.description}</p>
          <span class="admin-open">Open Module <span aria-hidden="true">→</span></span>`, 'admin-card ' + category.id)
      ).join('')}</nav>`;
  },

  renderCategory(id) {
    const navigation = App.getNavigationForRole('ADMIN');
    const category = navigation.find(item => item.routes && item.id === id);
    if (!category) return '';
    const home = { id: 'dashboard', label: 'Dashboard' };
    const modules = navigation.filter(item => category.routes.includes(item.id));
    return `<nav class="admin-crumb" aria-label="Breadcrumb">${this.link(home)} / <span aria-current="page">${category.label}</span></nav>
      <section class="admin-banner"><i data-lucide="${category.icon}"></i><h1>${category.label}</h1>
      <p>${category.description}</p></section>
      <nav class="admin-grid" aria-label="${category.label} modules">${modules.map(item => this.link(item,
        `<i class="admin-symbol" data-lucide="${item.icon}"></i><strong>${item.label}</strong><span aria-hidden="true">→</span>`,
        'admin-module ' + category.id)).join('')}</nav>
      ${this.link(home, '← Back to Dashboard', 'admin-back')}`;
  }
};

window.DashboardAdmin = DashboardAdmin;
