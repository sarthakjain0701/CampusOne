/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - DIGITAL LEARNING VIEW CONTROLLER
   Optimized with Per-Subject Lazy Loading, 12-Item Pagination, TTL Caching,
   Multi-Faceted Search & Filtering, and Firebase Storage Upload (URL Metadata)
   ========================================================================== */

const DigitalLearningView = {
  activeSubjectId: null,
  activeFilterType: 'ALL',
  subjectFilter: 'ALL',
  dateFilter: 'ALL',
  sortOrder: 'NEWEST',
  searchQuery: '',
  pageSize: 12,
  currentPage: 1,
  loading: true,
  _courseLoading: false,
  error: null,
  subjects: [],
  allResources: [],
  _subjectResourcesMap: {},
  _labResourcesList: [],
  _labLoaded: false,
  faculty: [],
  myResources: [],
  assignments: [],
  students: [],
  selectedSemester: 'ALL',
  _studentSemInitialized: false,
  _isFetching: false,
  initialized: false,
  activeTab: 'FACULTY',
  lmsSection: 'courses',
  labSearchQuery: '',
  labCategoryFilter: 'ALL',
  _uploadProgress: 0,

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _formatFileSize(bytes) {
    const n = Number(bytes || 0);
    if (!n || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  },

  render(params = {}) {
    const user = authService.getCurrentUser();
    if (!user) return `<div>Please log in.</div>`;

    if (params.lmsSection) {
      this.lmsSection = params.lmsSection;
      this.currentPage = 1;
      params.lmsSection = null;
    }
    if (params.tab) {
      this.activeTab = params.tab;
      params.tab = null;
    }
    if (params.clearSubject) {
      this.activeSubjectId = null;
      this.currentPage = 1;
      params.clearSubject = false;
    }
    if (params.filterType) {
      this.activeFilterType = params.filterType;
      this.currentPage = 1;
      params.filterType = null;
    }
    if (params.subjectId) {
      this.activeSubjectId = params.subjectId;
      this.lmsSection = 'courses';
      this.currentPage = 1;
      params.subjectId = null;
    }

    if (!this.initialized) {
      return `<div style="padding:3rem; text-align:center;">
                <div class="spinner" style="border:4px solid #F1F5F9; border-top:4px solid var(--color-primary); border-radius:50%; width:40px; height:40px; animation:spin 1s linear infinite; margin: 0 auto;"></div>
                <p style="margin-top:1rem; color:var(--color-text-muted);">Loading courses &amp; learning workspace...</p>
              </div>`;
    }

    if (this.error) {
      return `<div style="padding:3rem; text-align:center; color:var(--color-danger);">
                <i data-lucide="alert-circle" style="width:48px; height:48px; margin-bottom:1rem; color:var(--color-danger);"></i>
                <p>${this._escapeHtml(this.error)}</p>
                <button type="button" class="btn-primary" style="margin-top:1rem; margin-left:auto; margin-right:auto;" onclick="DigitalLearningView.fetchData()">Try Again</button>
              </div>`;
    }

    if (user.role && user.role.toUpperCase() === 'STUDENT') {
      return this.renderStudentView(user);
    } else if (AuthorizationService.isAcademicStaff(user)) {
      return this.renderFacultyView(user);
    } else {
      return this.renderAdminView(user);
    }
  },

  // --------------------------------------------------------------------------
  // FILTER, SORT & PAGINATION HELPERS (10–15 PER PAGE, SCALES TO 1000+ ITEMS)
  // --------------------------------------------------------------------------
  _applyResourceFilters(list, subjectsList = []) {
    const q = (this.searchQuery || '').trim().toLowerCase();
    const typeFilter = this.activeFilterType || 'ALL';
    const subFilter = this.subjectFilter || 'ALL';
    const dateFilter = this.dateFilter || 'ALL';
    const sortOrder = this.sortOrder || 'NEWEST';

    let cutoffDateStr = null;
    if (dateFilter !== 'ALL') {
      const days = dateFilter === '7D' ? 7 : (dateFilter === '30D' ? 30 : 90);
      cutoffDateStr = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
    }

    const filtered = (Array.isArray(list) ? list : []).filter(r => {
      if (!r || r.status !== 'ACTIVE') return false;
      if (typeFilter !== 'ALL' && r.resourceType !== typeFilter) return false;
      if (subFilter !== 'ALL' && r.subjectId !== subFilter) return false;
      if (cutoffDateStr && r.uploadedAt && String(r.uploadedAt) < cutoffDateStr) return false;
      if (q) {
        const sub = subjectsList.find(s => s.id === r.subjectId);
        const hay = [
          r.title,
          r.description,
          r.fileName,
          r.resourceType,
          r.laboratoryName,
          sub ? sub.name : '',
          sub ? sub.code : ''
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortOrder === 'OLDEST') {
      return filtered.toSorted((a, b) => String(a.uploadedAt || '').localeCompare(String(b.uploadedAt || '')));
    }
    if (sortOrder === 'TITLE_ASC') {
      return filtered.toSorted((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    }
    return filtered.toSorted((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')));
  },

  _paginateList(list) {
    const total = list.length;
    const size = Math.max(1, this.pageSize || 12);
    const totalPages = Math.max(1, Math.ceil(total / size));
    if (this.currentPage > totalPages) this.currentPage = totalPages;
    if (this.currentPage < 1) this.currentPage = 1;
    const startIdx = (this.currentPage - 1) * size;
    const items = list.slice(startIdx, startIdx + size);
    return { items, total, totalPages, startIdx, endIdx: startIdx + items.length };
  },

  _renderPaginationHtml(pageInfo) {
    if (!pageInfo || pageInfo.total <= (this.pageSize || 12)) return '';
    const { total, totalPages, startIdx, endIdx } = pageInfo;
    const cur = this.currentPage;

    const pages = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - cur) <= 1) {
        pages.push(p);
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...');
      }
    }

    return `
      <nav class="stu-pagination-bar" aria-label="Resource pagination">
        <span style="font-size:0.82rem; font-weight:600; color:#475569;">
          Showing <strong>${startIdx + 1}–${endIdx}</strong> of <strong>${total}</strong> resources
        </span>
        <div class="stu-pagination-pages">
          <button type="button" class="stu-page-btn" ${cur <= 1 ? 'disabled' : ''} onclick="DigitalLearningView.goToPage(${cur - 1})">Prev</button>
          ${pages.map(p => p === '...'
            ? `<span style="padding:0 4px; color:#64748B;">…</span>`
            : `<button type="button" class="stu-page-btn" ${p === cur ? 'aria-current="page"' : ''} onclick="DigitalLearningView.goToPage(${p})">${p}</button>`
          ).join('')}
          <button type="button" class="stu-page-btn" ${cur >= totalPages ? 'disabled' : ''} onclick="DigitalLearningView.goToPage(${cur + 1})">Next</button>
        </div>
      </nav>
    `;
  },

  _renderFilterBarHtml({ placeholder = 'Search books, notes, topics, or file names...', showSubjectFilter = false, showTypeFilter = false, subjects = [], typeOptions = [] } = {}) {
    const hasFilters = Boolean(this.searchQuery || (this.activeFilterType && this.activeFilterType !== 'ALL') || (this.subjectFilter && this.subjectFilter !== 'ALL') || (this.dateFilter && this.dateFilter !== 'ALL') || (this.sortOrder && this.sortOrder !== 'NEWEST'));
    return `
      <search class="stu-lms-filter-bar" aria-label="Filter study materials">
        <div class="search-box">
          <i data-lucide="search" aria-hidden="true"></i>
          <input
            type="search"
            id="lms-resource-search"
            class="search-input"
            placeholder="${this._escapeHtml(placeholder)}"
            value="${this._escapeHtml(this.searchQuery || '')}"
            oninput="DigitalLearningView.handleSearch(this.value)"
          >
        </div>
        ${showSubjectFilter ? `
          <select class="form-control" aria-label="Filter by subject" onchange="DigitalLearningView.filterBySubject(this.value)">
            <option value="ALL" ${this.subjectFilter === 'ALL' ? 'selected' : ''}>All Subjects</option>
            ${subjects.map(s => `<option value="${this._escapeHtml(s.id)}" ${this.subjectFilter === s.id ? 'selected' : ''}>${this._escapeHtml(s.code || s.name)}</option>`).join('')}
          </select>
        ` : ''}
        ${showTypeFilter ? `
          <select class="form-control" aria-label="Filter by resource type" onchange="DigitalLearningView.filterCategory(this.value)">
            <option value="ALL" ${this.activeFilterType === 'ALL' ? 'selected' : ''}>All Types</option>
            ${typeOptions.map(opt => `<option value="${this._escapeHtml(opt.value)}" ${this.activeFilterType === opt.value ? 'selected' : ''}>${this._escapeHtml(opt.label)}</option>`).join('')}
          </select>
        ` : ''}
        <select class="form-control" aria-label="Filter by upload date" onchange="DigitalLearningView.filterDate(this.value)">
          <option value="ALL" ${this.dateFilter === 'ALL' ? 'selected' : ''}>Any Upload Date</option>
          <option value="7D" ${this.dateFilter === '7D' ? 'selected' : ''}>Last 7 Days</option>
          <option value="30D" ${this.dateFilter === '30D' ? 'selected' : ''}>Last 30 Days</option>
          <option value="90D" ${this.dateFilter === '90D' ? 'selected' : ''}>Last 90 Days</option>
        </select>
        <select class="form-control" aria-label="Sort resources" onchange="DigitalLearningView.changeSort(this.value)">
          <option value="NEWEST" ${this.sortOrder === 'NEWEST' ? 'selected' : ''}>Newest First</option>
          <option value="OLDEST" ${this.sortOrder === 'OLDEST' ? 'selected' : ''}>Oldest First</option>
          <option value="TITLE_ASC" ${this.sortOrder === 'TITLE_ASC' ? 'selected' : ''}>Title A–Z</option>
        </select>
        ${hasFilters ? `<button type="button" class="btn-secondary btn-sm" onclick="DigitalLearningView.resetAllFilters()">Reset</button>` : ''}
      </search>
    `;
  },

  // --------------------------------------------------------------------------
  // STUDENT VIEW
  // --------------------------------------------------------------------------
  _getScopedStudentSubjects(student) {
    const studentSem = Number(student.currentSemester || student.semester) || 1;
    const studentDept = student.department || 'CSE';
    if (this.selectedSemester === 'ALL' && !this._studentSemInitialized) {
      this._studentSemInitialized = true;
      this.selectedSemester = String(studentSem);
    }

    if (this.selectedSemester === 'ALL') {
      return (this.subjects || []).filter(s => !s.department || s.department === studentDept);
    }
    return (this.subjects || []).filter(s =>
      (!s.department || s.department === studentDept) &&
      Number(s.semester) === Number(this.selectedSemester)
    );
  },

  renderStudentView(user) {
    if (!this.students || this.students.length === 0) {
      return `<div style="padding:3rem; text-align:center; color:var(--color-danger);">
                <i data-lucide="alert-circle" style="width:48px; height:48px; margin-bottom:1rem; color:var(--color-danger);"></i>
                <p>Student profile could not be loaded. Please try refreshing.</p>
                <button type="button" class="btn-primary" style="margin-top:1rem; margin-left:auto; margin-right:auto;" onclick="DigitalLearningView.fetchData()">Try Again</button>
              </div>`;
    }

    const student = this.students.find(s => s.email === user.email || s.userId === user.uid) || this.students[0];
    const studentSem = Number(student.currentSemester || student.semester) || 1;
    const subjects = this._getScopedStudentSubjects(student);

    this.activeTab = this.activeTab || 'FACULTY';
    this.lmsSection = this.lmsSection || (this.activeTab === 'LAB' ? 'lab' : 'courses');

    const semOptions = [];
    for (let s = 1; s <= Math.max(studentSem, 8); s++) {
      semOptions.push(`<option value="${s}" ${String(this.selectedSemester) === String(s) ? 'selected' : ''}>Semester ${s}${s === studentSem ? ' (Current)' : ''}</option>`);
    }
    const isHistoricalLms = this.selectedSemester !== 'ALL' && Number(this.selectedSemester) < studentSem;
    const reviewedSet = (typeof LearningResourceService !== 'undefined' && LearningResourceService.getReviewedResourceIds)
      ? LearningResourceService.getReviewedResourceIds(user)
      : new Set();

    const headerAndTabsHtml = `
      <div class="page-header" style="margin-bottom:12px;">
        <div>
          <h1 style="margin:0 0 2px; font-size:1.45rem;">MY COURSES &amp; STUDY MATERIALS</h1>
          <p style="margin:0; font-size:0.86rem;">
            Lazy-loaded, paginated course resources organized by semester and subject.
            ${isHistoricalLms ? '<span class="status-badge active" style="margin-left:6px;">Historical Semester (Read-Only)</span>' : ''}
          </p>
        </div>
        <select class="form-control" aria-label="Filter learning resources by semester" onchange="DigitalLearningView.selectStudentSemester(this.value)" style="min-width:170px; font-weight:600;">
          ${semOptions.join('')}
          <option value="ALL" ${this.selectedSemester === 'ALL' ? 'selected' : ''}>All Semesters</option>
        </select>
      </div>
      <div class="stu-lms-subtabs" role="group" aria-label="Learning Space sections">
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.lmsSection === 'courses' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('courses')">
          <i data-lucide="book-open" style="width:15px; height:15px;" aria-hidden="true"></i> My Courses
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.lmsSection === 'materials' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('materials')">
          <i data-lucide="file-text" style="width:15px; height:15px;" aria-hidden="true"></i> Books &amp; Notes
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.lmsSection === 'assignments' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('assignments')">
          <i data-lucide="clipboard-list" style="width:15px; height:15px;" aria-hidden="true"></i> Assignments
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.lmsSection === 'videos' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('videos')">
          <i data-lucide="play-circle" style="width:15px; height:15px;" aria-hidden="true"></i> Video Lectures
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.lmsSection === 'quizzes' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('quizzes')">
          <i data-lucide="help-circle" style="width:15px; height:15px;" aria-hidden="true"></i> Quizzes
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.activeTab === 'LAB' || this.lmsSection === 'lab' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('lab')">
          <i data-lucide="flask-conical" style="width:15px; height:15px;" aria-hidden="true"></i> Lab Resources
        </button>
      </div>
    `;

    let bodyHtml = '';

    // 1. LAB RESOURCES (PAGINATED 12 PER PAGE)
    if (this.activeTab === 'LAB' || this.lmsSection === 'lab') {
      const labList = (this._labResourcesList || []).filter(r => r && r.status === 'ACTIVE');
      let filteredLab = labList;
      if (this.labCategoryFilter && this.labCategoryFilter !== 'ALL') {
        filteredLab = filteredLab.filter(r => r.resourceType === this.labCategoryFilter);
      }
      if (this.labSearchQuery) {
        const q = this.labSearchQuery.toLowerCase();
        filteredLab = filteredLab.filter(r =>
          String(r.title || '').toLowerCase().includes(q) ||
          String(r.laboratoryName || '').toLowerCase().includes(q)
        );
      }
      const pageInfo = this._paginateList(filteredLab);
      const labCategories = [
        'LAB MANUAL', 'PRACTICAL GUIDE', 'EXPERIMENT PROCEDURE', 'EQUIPMENT MANUAL',
        'LAB SYLLABUS', 'LAB INSTRUCTIONS', 'SAFETY GUIDELINES', 'REFERENCE MATERIAL', 'OTHER LAB MATERIAL'
      ];

      bodyHtml = `
        <search class="stu-lms-filter-bar" aria-label="Filter lab resources">
          <div class="search-box">
            <i data-lucide="search" aria-hidden="true"></i>
            <input type="search" class="search-input" placeholder="Search lab manuals or laboratory..." value="${this._escapeHtml(this.labSearchQuery)}" oninput="DigitalLearningView.handleLabSearch(this.value)">
          </div>
          <select class="form-control" aria-label="Filter by lab category" onchange="DigitalLearningView.filterLabCategory(this.value)">
            <option value="ALL">All Lab Categories</option>
            ${labCategories.map(c => `<option value="${c}" ${this.labCategoryFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </search>
        ${this._courseLoading ? `<div class="stu-state-box">Loading laboratory resources...</div>` : (pageInfo.total === 0 ? `
          <div class="stu-state-box">No laboratory learning materials match your current filters.</div>
        ` : `
          <div class="stu-materials-grid">
            ${pageInfo.items.map(r => this.renderLabResourceCard(r, reviewedSet)).join('')}
          </div>
          ${this._renderPaginationHtml(pageInfo)}
        `)}
      `;
      return headerAndTabsHtml + bodyHtml;
    }

    // 2. SINGLE OPENED SUBJECT (TRUE LAZY LOAD + 12-ITEM PAGINATION)
    if (this.lmsSection === 'courses' && this.activeSubjectId) {
      const selectedSubject = subjects.find(s => s.id === this.activeSubjectId) || (this.subjects || []).find(s => s.id === this.activeSubjectId);
      if (selectedSubject) {
        const subjectResources = this._subjectResourcesMap[selectedSubject.id]
          || (this.allResources || []).filter(r => r && r.subjectId === selectedSubject.id && r.status === 'ACTIVE');
        const filtered = this._applyResourceFilters(subjectResources, subjects);
        const pageInfo = this._paginateList(filtered);

        bodyHtml = `
          <div class="stu-panel" style="margin-bottom:12px; padding:12px 16px;">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
              <div>
                <button type="button" class="btn-secondary btn-sm" onclick="DigitalLearningView.clearSubject()" style="margin-bottom:6px;">
                  <i data-lucide="arrow-left" style="width:14px; height:14px;" aria-hidden="true"></i> Back to My Courses
                </button>
                <h2 style="margin:0; font-size:1.2rem; color:#071D49;">${this._escapeHtml(selectedSubject.name)} (${this._escapeHtml(selectedSubject.code || 'SUB')})</h2>
                <p style="margin:2px 0 0; font-size:0.84rem; color:#64748B;">
                  Semester ${this._escapeHtml(selectedSubject.semester || '—')} · ${this._escapeHtml(selectedSubject.department || 'CSE')} · Credits: ${this._escapeHtml(selectedSubject.credits || 4)}
                </p>
              </div>
              <span class="status-badge active">${filtered.length} Matching (${subjectResources.length} Total)</span>
            </div>
          </div>

          ${this._renderFilterBarHtml({
            placeholder: `Search books, PDFs, or notes in ${selectedSubject.code || selectedSubject.name}...`,
            showTypeFilter: true,
            typeOptions: [
              { value: 'BOOK', label: 'Books' },
              { value: 'NOTES', label: 'Notes' },
              { value: 'TUTE', label: 'Tutorial Sheets' },
              { value: 'ASSIGNMENT', label: 'Assignments' },
              { value: 'VIDEO', label: 'Video Lectures' },
              { value: 'OTHER', label: 'Other' }
            ]
          })}

          ${this._courseLoading ? `<div class="stu-state-box">Loading resources for ${this._escapeHtml(selectedSubject.name)}...</div>` : (pageInfo.total === 0 ? `
            <div class="stu-state-box">No resources uploaded or matching filters for this course yet.</div>
          ` : `
            <div class="stu-materials-grid">
              ${pageInfo.items.map(r => this.renderResourceCard(r, subjects, reviewedSet)).join('')}
            </div>
            ${this._renderPaginationHtml(pageInfo)}
          `)}
        `;
        return headerAndTabsHtml + bodyHtml;
      }
    }

    // 3. BOOKS & NOTES / ASSIGNMENTS / VIDEOS / QUIZZES TABS (PAGINATED 12 PER PAGE)
    if (['materials', 'assignments', 'videos', 'quizzes'].includes(this.lmsSection)) {
      const allSecResources = (this.allResources || []).filter(r => r && r.status === 'ACTIVE');
      let sectionBase = allSecResources;
      let placeholder = 'Search books, notes, or materials...';
      let emptyTitle = 'No study materials published for this semester.';
      let showTypeFilter = false;

      if (this.lmsSection === 'assignments') {
        sectionBase = allSecResources.filter(r => r.resourceType === 'ASSIGNMENT');
        placeholder = 'Search assignments by title or course...';
        emptyTitle = 'No assignments published for this semester yet.';
      } else if (this.lmsSection === 'videos') {
        sectionBase = allSecResources.filter(r => r.resourceType === 'VIDEO' || String(r.fileUrl || '').includes('youtu'));
        placeholder = 'Search video lectures by topic or course...';
        emptyTitle = 'No video lectures uploaded for this semester yet.';
      } else if (this.lmsSection === 'quizzes') {
        sectionBase = allSecResources.filter(r => r.resourceType === 'QUIZ');
        placeholder = 'Search quizzes by title or course...';
        emptyTitle = 'No quizzes published for this semester yet.';
      } else {
        sectionBase = allSecResources.filter(r => ['BOOK', 'NOTES', 'TUTE', 'OTHER'].includes(r.resourceType));
        showTypeFilter = true;
      }

      const filtered = this._applyResourceFilters(sectionBase, subjects);
      const pageInfo = this._paginateList(filtered);

      bodyHtml = `
        ${this._renderFilterBarHtml({
          placeholder,
          showSubjectFilter: true,
          showTypeFilter,
          subjects,
          typeOptions: [
            { value: 'BOOK', label: 'Books' },
            { value: 'NOTES', label: 'Notes' },
            { value: 'TUTE', label: 'Tutorial Sheets' },
            { value: 'OTHER', label: 'Other' }
          ]
        })}
        ${this._courseLoading ? `<div class="stu-state-box">Loading semester materials...</div>` : (pageInfo.total === 0 ? `
          <div class="stu-state-box">
            <h2 style="font-size:1.08rem; font-weight:700; color:#071D49; margin:0 0 4px;">${emptyTitle}</h2>
            <p style="margin:0; font-size:0.86rem;">Try clearing filters or switching to another semester.</p>
          </div>
        ` : `
          <div class="stu-materials-grid">
            ${pageInfo.items.map(r => this.renderResourceCard(r, subjects, reviewedSet)).join('')}
          </div>
          ${this._renderPaginationHtml(pageInfo)}
        `)}
      `;
      return headerAndTabsHtml + bodyHtml;
    }

    // 4. MY COURSES GRID (ZERO UPFRONT BULK RESOURCE LOAD; LAZY-LOADS ON COURSE OPEN)
    const courseQuery = (this.searchQuery || '').trim().toLowerCase();
    const visibleCourses = courseQuery
      ? subjects.filter(s =>
        String(s.name || '').toLowerCase().includes(courseQuery) ||
        String(s.code || '').toLowerCase().includes(courseQuery)
      )
      : subjects;
    const coursePage = this._paginateList(visibleCourses);

    bodyHtml = `
      <search class="stu-lms-filter-bar" aria-label="Search enrolled courses">
        <div class="search-box">
          <i data-lucide="search" aria-hidden="true"></i>
          <input
            type="search"
            class="search-input"
            placeholder="Filter courses by subject name or code..."
            value="${this._escapeHtml(this.searchQuery || '')}"
            oninput="DigitalLearningView.handleSearch(this.value)"
          >
        </div>
        ${this.searchQuery ? `<button type="button" class="btn-secondary btn-sm" onclick="DigitalLearningView.handleSearch('')">Clear</button>` : ''}
      </search>

      ${coursePage.total === 0 ? `
        <div class="stu-state-box">No courses found for this semester and department.</div>
      ` : `
        <div class="stu-courses-grid">
          ${coursePage.items.map(sub => {
            const cachedList = this._subjectResourcesMap[sub.id]
              || (typeof LearningResourceService !== 'undefined' && LearningResourceService.getCachedSubjectResources
                ? LearningResourceService.getCachedSubjectResources(sub.id)
                : null);
            const countText = Array.isArray(cachedList)
              ? `${cachedList.length} Resources (Cached)`
              : 'Click to lazy-load resources';

            return `
              <article class="stu-course-card">
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <span class="stu-file-badge">${this._escapeHtml(sub.code || 'SUB')}</span>
                    <span style="font-size:0.75rem; font-weight:600; color:#64748B;">Sem ${this._escapeHtml(sub.semester || '—')}</span>
                  </div>
                  <h3 style="margin:0 0 4px; font-size:0.98rem; font-weight:800; color:#071D49;">${this._escapeHtml(sub.name || 'Course')}</h3>
                  <div style="font-size:0.77rem; color:#0F766E; font-weight:700;">${countText}</div>
                </div>
                <button type="button" class="btn-primary btn-sm" style="width:100%; justify-content:center;" onclick="DigitalLearningView.openSubject('${this._escapeHtml(sub.id)}')">
                  <i data-lucide="book-open" style="width:15px; height:15px;" aria-hidden="true"></i>
                  <span>Open Course</span>
                </button>
              </article>
            `;
          }).join('')}
        </div>
        ${this._renderPaginationHtml(coursePage)}
      `}
    `;

    return headerAndTabsHtml + bodyHtml;
  },

  renderLabResourceCard(resource, reviewedSet = new Set()) {
    const isReviewed = reviewedSet.has(resource.id);
    const sizeText = this._formatFileSize(resource.fileSize);
    return `
      <div class="resource-card stu-material-card">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:0.4rem;">
            <span class="stu-file-badge">${this._escapeHtml(resource.resourceType || 'LAB')}</span>
            <span style="font-size:0.74rem; color:#64748B;">${this._escapeHtml(resource.uploadedAt || '')}</span>
          </div>
          ${resource.laboratoryName ? `<div style="font-size:0.74rem; color:#0F766E; font-weight:700; margin-bottom:3px;">${this._escapeHtml(resource.laboratoryName)}</div>` : ''}
          <h4 style="font-size:0.94rem; font-weight:700; color:#071D49; margin:0 0 4px;">${this._escapeHtml(resource.title || 'Lab Resource')}</h4>
          <p style="font-size:0.8rem; color:#475569; line-height:1.4; margin:0 0 6px;">${this._escapeHtml(resource.description || 'No description provided.')}</p>
          ${sizeText ? `<div style="font-size:0.72rem; color:#64748B;">Size: ${this._escapeHtml(sizeText)}</div>` : ''}
        </div>
        <div style="border-top:1px solid #F1F5F9; padding-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.openResourceModal('${this._escapeHtml(resource.id)}')">Open</button>
          <button type="button" class="btn-primary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.downloadResource('${this._escapeHtml(resource.id)}')">Download</button>
          <button type="button" class="btn-secondary btn-sm" onclick="DigitalLearningView.toggleReviewed('${this._escapeHtml(resource.id)}')" aria-pressed="${isReviewed ? 'true' : 'false'}" title="Mark learning progress">
            ${isReviewed ? 'Reviewed ✓' : 'Mark Done'}
          </button>
        </div>
      </div>
    `;
  },

  renderResourceCard(resource, subjectList = null, reviewedSet = new Set()) {
    const subs = subjectList || this.subjects || [];
    const sub = subs.find(s => s.id === resource.subjectId);
    const fileStr = String(resource.fileName || '').toLowerCase();
    const isReviewed = reviewedSet.has(resource.id);
    const sizeText = this._formatFileSize(resource.fileSize);
    let fileIcon = 'file-text';
    if (fileStr.endsWith('.ppt') || fileStr.endsWith('.pptx')) fileIcon = 'presentation';
    else if (resource.resourceType === 'VIDEO' || fileStr.endsWith('.mp4') || fileStr.endsWith('.webm')) fileIcon = 'play-circle';
    else if (String(resource.fileUrl || resource.url || '').startsWith('http')) fileIcon = 'external-link';

    return `
      <article class="resource-card stu-material-card">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:0.4rem;">
            <span class="stu-file-badge">
              <i data-lucide="${fileIcon}" style="width:12px; height:12px;" aria-hidden="true"></i>
              ${this._escapeHtml(resource.resourceType || 'FILE')}
            </span>
            <span style="font-size:0.74rem; color:#64748B;">${this._escapeHtml(resource.uploadedAt || '')}</span>
          </div>
          ${sub ? `<div style="font-size:0.74rem; color:#0F766E; font-weight:700; margin-bottom:2px;">${this._escapeHtml(sub.name)} (${this._escapeHtml(sub.code || '')})</div>` : ''}
          <h4 style="font-size:0.94rem; font-weight:700; color:#071D49; margin:0 0 4px;">${this._escapeHtml(resource.title || 'Learning Resource')}</h4>
          <p style="font-size:0.8rem; color:#475569; line-height:1.4; margin:0 0 6px;">${this._escapeHtml(resource.description || 'No description provided.')}</p>
          ${(sizeText || resource.dueDate) ? `
            <div style="font-size:0.72rem; color:#64748B; display:flex; gap:8px; flex-wrap:wrap;">
              ${sizeText ? `<span>${this._escapeHtml(sizeText)}</span>` : ''}
              ${resource.dueDate ? `<span style="color:#B45309; font-weight:700;">Due: ${this._escapeHtml(String(resource.dueDate).split('T')[0])}</span>` : ''}
            </div>
          ` : ''}
        </div>

        <div style="border-top:1px solid #F1F5F9; padding-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn-secondary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.openResourceModal('${this._escapeHtml(resource.id)}')">
            <i data-lucide="eye" style="width:14px; height:14px;" aria-hidden="true"></i> Open
          </button>
          <button type="button" class="btn-primary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.downloadResource('${this._escapeHtml(resource.id)}')">
            <i data-lucide="download" style="width:14px; height:14px;" aria-hidden="true"></i> Download
          </button>
          <button type="button" class="btn-secondary btn-sm" onclick="DigitalLearningView.toggleReviewed('${this._escapeHtml(resource.id)}')" aria-pressed="${isReviewed ? 'true' : 'false'}">
            ${isReviewed ? 'Reviewed ✓' : 'Mark Done'}
          </button>
        </div>
      </article>
    `;
  },

  // --------------------------------------------------------------------------
  // FACULTY & ADMIN VIEWS (PRESERVED)
  // --------------------------------------------------------------------------
  renderFacultyView(user) {
    const assignments = this.assignments || [];
    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const myResources = this.myResources || [];

    return `
      <div class="page-header" style="display:flex; align-items:center; justify-content:space-between;">
        <div>
          <h1>DIGITAL LEARNING MANAGEMENT</h1>
          <p>Upload and manage academic resources for your assigned subjects.</p>
        </div>
        <button type="button" class="btn-primary" onclick="DigitalLearningView.openUploadModal()">
          <i data-lucide="upload-cloud"></i> Upload Resource
        </button>
      </div>

      <div class="card" style="margin-bottom:1.5rem;">
        <div class="card-header">
          <h3 class="card-title"><i data-lucide="book-open"></i> My Assigned Subjects</h3>
        </div>
        <div class="my-subjects-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap:1rem;">
          ${assignments.length === 0 ? `
            <p style="color:var(--color-text-muted);">No subjects assigned yet.</p>
          ` : assignments.map(asgn => {
            const sub = subjects.find(s => s.id === asgn.subjectId);
            const count = myResources.filter(r => r.subjectId === asgn.subjectId).length;
            return `
              <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:1rem; display:flex; align-items:center; justify-content:space-between;">
                <div>
                  <h4 style="font-size:0.95rem; font-weight:700; margin:0;">${this._escapeHtml(sub ? sub.name : asgn.subjectId)}</h4>
                  <span style="font-size:0.8rem; color:var(--color-text-muted);">${this._escapeHtml(sub ? sub.code : '')} | ${count} Resources</span>
                </div>
                <button type="button" class="btn-secondary" onclick="DigitalLearningView.openUploadModal('${this._escapeHtml(asgn.subjectId)}')">
                  + Upload
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><i data-lucide="file-text"></i> My Uploaded Resources (${myResources.length})</h3>
        </div>

        ${myResources.length === 0 ? `
          <div style="padding:2rem; text-align:center; color:var(--color-text-muted);">
            No learning resources uploaded yet. Click <strong>Upload Resource</strong> above to get started.
          </div>
        ` : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Subject</th>
                  <th>Type</th>
                  <th>File Name</th>
                  <th>Uploaded Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${myResources.map(r => {
                  const sub = subjects.find(s => s.id === r.subjectId);
                  return `
                    <tr>
                      <td><strong>${this._escapeHtml(r.title)}</strong></td>
                      <td>${this._escapeHtml(sub ? sub.name : r.subjectId)}</td>
                      <td><span class="status-badge">${this._escapeHtml(r.resourceType)}</span></td>
                      <td><code>${this._escapeHtml(r.fileName)}</code></td>
                      <td>${this._escapeHtml(r.uploadedAt)}</td>
                      <td><span class="status-badge">${this._escapeHtml(r.status)}</span></td>
                      <td>
                        <button type="button" class="btn-icon" title="Edit" onclick="DigitalLearningView.openEditModal('${this._escapeHtml(r.id)}')"><i data-lucide="edit-2"></i></button>
                        <button type="button" class="btn-icon" style="color:var(--color-danger);" title="Delete" onclick="DigitalLearningView.deleteResource('${this._escapeHtml(r.id)}')"><i data-lucide="trash-2"></i></button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  },

  renderAdminView(user) {
    const resources = this.allResources || [];
    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }

    return `
      <div class="page-header" style="display:flex; align-items:center; justify-content:space-between;">
        <div>
          <h1>LEARNING RESOURCE MANAGEMENT</h1>
          <p>Global oversight of digital notes, assignments, tutorial sheets, and references across all departments.</p>
        </div>
        <button type="button" class="btn-primary" onclick="DigitalLearningView.openUploadModal()">
          <i data-lucide="plus-circle"></i> Add Resource
        </button>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><i data-lucide="database"></i> All Digital Resources (${resources.length})</h3>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Subject</th>
                <th>Type</th>
                <th>File</th>
                <th>Uploaded By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${resources.map(r => {
                const sub = subjects.find(s => s.id === r.subjectId);
                return `
                  <tr>
                    <td><strong>${this._escapeHtml(r.title)}</strong></td>
                    <td>${this._escapeHtml(sub ? sub.name : r.subjectId)} <br><small style="color:var(--color-text-muted)">${r.laboratoryName ? 'Lab: ' + this._escapeHtml(r.laboratoryName) : ''}</small></td>
                    <td><span class="status-badge active">${this._escapeHtml(r.resourceType)}</span></td>
                    <td><code>${this._escapeHtml(r.fileName)}</code></td>
                    <td>
                      <small>${this._escapeHtml(r.uploadedBy || r.facultyId || 'Admin')}</small><br>
                      <small style="color:var(--color-text-muted)">${this._escapeHtml(r.uploadedAt || '')}</small>
                    </td>
                    <td><span class="status-badge">${this._escapeHtml(r.status)}</span></td>
                    <td>
                      <button type="button" class="btn-icon" title="Edit" onclick="DigitalLearningView.openEditModal('${this._escapeHtml(r.id)}')"><i data-lucide="edit-2"></i></button>
                      <button type="button" class="btn-icon" style="color:var(--color-danger);" title="Delete" onclick="DigitalLearningView.deleteResource('${this._escapeHtml(r.id)}')"><i data-lucide="trash-2"></i></button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // --------------------------------------------------------------------------
  // NAVIGATION, FILTERING & PAGINATION CONTROLLERS
  // --------------------------------------------------------------------------
  switchTab(tabId) {
    this.activeTab = tabId;
    this.lmsSection = tabId === 'LAB' ? 'lab' : 'courses';
    this.currentPage = 1;
    this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
  },

  switchLmsSection(section) {
    this.lmsSection = section;
    this.activeTab = section === 'lab' ? 'LAB' : 'FACULTY';
    this.currentPage = 1;
    if (section !== 'courses') {
      this.activeSubjectId = null;
    }
    if (window.App && window.App.openStudentLmsSection) {
      const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
      if (user && user.role === 'STUDENT') {
        window.App.openStudentLmsSection(section, section === 'courses' && this.activeSubjectId ? { subjectId: this.activeSubjectId } : {});
        return;
      }
    }
    this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
  },

  async openSubject(subjectId) {
    this.activeSubjectId = subjectId;
    this.currentPage = 1;
    await this._loadSubjectResourcesIfNeeded(subjectId);
    App.renderCurrentView();
  },

  clearSubject() {
    this.activeSubjectId = null;
    this.currentPage = 1;
    App.renderCurrentView();
  },

  filterCategory(type) {
    this.activeFilterType = type || 'ALL';
    this.currentPage = 1;
    App.renderCurrentView();
  },

  filterBySubject(subjectId) {
    this.subjectFilter = subjectId || 'ALL';
    this.currentPage = 1;
    App.renderCurrentView();
  },

  filterDate(range) {
    this.dateFilter = range || 'ALL';
    this.currentPage = 1;
    App.renderCurrentView();
  },

  changeSort(order) {
    this.sortOrder = order || 'NEWEST';
    this.currentPage = 1;
    App.renderCurrentView();
  },

  resetAllFilters() {
    this.searchQuery = '';
    this.activeFilterType = 'ALL';
    this.subjectFilter = 'ALL';
    this.dateFilter = 'ALL';
    this.sortOrder = 'NEWEST';
    this.currentPage = 1;
    App.renderCurrentView();
  },

  goToPage(page) {
    this.currentPage = Math.max(1, Number(page) || 1);
    App.renderCurrentView();
  },

  handleLabSearch(val) {
    this.labSearchQuery = val;
    this.currentPage = 1;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => App.renderCurrentView(), 220);
  },

  filterLabCategory(val) {
    this.labCategoryFilter = val;
    this.currentPage = 1;
    App.renderCurrentView();
  },

  handleSearch(val) {
    this.searchQuery = val;
    this.currentPage = 1;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => App.renderCurrentView(), 220);
  },

  selectStudentSemester(sem) {
    this._studentSemInitialized = true;
    this.selectedSemester = sem || 'ALL';
    this.activeSubjectId = null;
    this.subjectFilter = 'ALL';
    this.currentPage = 1;
    this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
  },

  filterSemester(val) {
    this.selectStudentSemester(val);
  },

  toggleReviewed(resourceId) {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || typeof LearningResourceService === 'undefined') return;
    const nowReviewed = LearningResourceService.toggleResourceReviewed(resourceId, user);
    UIService.showToast(nowReviewed ? 'Marked as reviewed in Learning Progress.' : 'Unmarked from Learning Progress.', 'info');
    App.renderCurrentView();
  },

  async openResourceModal(resourceId) {
    const res = await LearningResourceService.getResourceById(resourceId);
    if (!res) return;
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role === 'STUDENT' && LearningResourceService.toggleResourceReviewed) {
      LearningResourceService.toggleResourceReviewed(resourceId, user, true);
    }

    const sizeText = this._formatFileSize(res.fileSize);
    UIService.openModal(
      this._escapeHtml(res.title || 'Learning Resource'),
      `
        <div style="line-height:1.6;">
          <p><strong>Resource Type:</strong> ${this._escapeHtml(res.resourceType)}</p>
          <p><strong>File Name:</strong> <code>${this._escapeHtml(res.fileName)}</code>${sizeText ? ` (${this._escapeHtml(sizeText)})` : ''}</p>
          <p><strong>Description:</strong></p>
          <div style="background:#F8FAFC; padding:0.75rem; border-radius:6px; font-size:0.9rem;">
            ${this._escapeHtml(res.description || 'No additional details provided.')}
          </div>
          <p style="margin-top:1rem; font-size:0.8rem; color:var(--color-text-muted);">Uploaded on: ${this._escapeHtml(res.uploadedAt || '—')}</p>
        </div>
      `,
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Open / Download', className: 'btn-primary', onClick: async () => { UIService.closeModal(); this.downloadResource(resourceId); } }
      ]
    );
  },

  async downloadResource(resourceId) {
    const res = await LearningResourceService.getResourceById(resourceId);
    if (!res) return;
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role === 'STUDENT' && LearningResourceService.toggleResourceReviewed) {
      LearningResourceService.toggleResourceReviewed(resourceId, user, true);
    }

    const url = String(res.fileUrl || res.url || '').trim();
    if (url && url !== '#' && /^https?:\/\//i.test(url)) {
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      UIService.showToast(`Opening ${res.fileName || res.title}...`, 'success');
      return;
    }

    UIService.showToast(`No downloadable Storage or external URL attached to "${res.title || 'this record'}".`, 'info');
  },

  // --------------------------------------------------------------------------
  // FACULTY/ADMIN UPLOAD & EDIT MODALS (FIREBASE STORAGE -> URL METADATA ONLY)
  // --------------------------------------------------------------------------
  openUploadModal(presetSubjectId = '') {
    let subjects = this.subjects || [];
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const modalHtml = `
      <form id="upload-resource-form">
        <div class="form-group" style="margin-bottom:0.85rem;">
          <label class="form-label" for="res-title">Resource Title <span style="color:red;">*</span></label>
          <input type="text" id="res-title" class="form-control" placeholder="e.g. Unit 1 Notes" required>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-bottom:0.85rem;">
          <div class="form-group">
            <label class="form-label" for="res-subject">Subject <span style="color:red;">*</span></label>
            <select id="res-subject" class="form-control" required>
              ${subjects.map(s => `
                <option value="${this._escapeHtml(s.id)}" ${s.id === presetSubjectId ? 'selected' : ''}>${this._escapeHtml(s.name)} (${this._escapeHtml(s.code)})</option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="res-type">Resource Type <span style="color:red;">*</span></label>
            <select id="res-type" class="form-control" required>
              <option value="NOTES">NOTES</option>
              <option value="BOOK">BOOK</option>
              <option value="ASSIGNMENT">ASSIGNMENT</option>
              <option value="TUTE">TUTE</option>
              <option value="VIDEO">VIDEO LECTURE</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>
        </div>

        <div class="form-group" style="margin-bottom:0.85rem;">
          <label class="form-label" for="res-desc">Description</label>
          <textarea id="res-desc" class="form-control" rows="2" placeholder="Brief summary of topic covered..."></textarea>
        </div>

        <div class="form-group" style="margin-bottom:0.85rem;">
          <label class="form-label" for="res-due-date">Due Date (Optional, for Assignments)</label>
          <input type="date" id="res-due-date" class="form-control">
        </div>

        <div class="form-group" style="margin-bottom:0.85rem;">
          <label class="form-label" for="res-file">Upload Document to Firebase Storage (PDF / PPT / Doc)</label>
          <input type="file" id="res-file" class="form-control" accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4">
          <small style="color:var(--color-text-muted); font-size:0.74rem;">Files are uploaded to Firebase Storage; only download URLs and metadata are stored in Firestore (max 25MB).</small>
        </div>

        <div class="form-group" style="margin-bottom:0.85rem;">
          <label class="form-label" for="res-url">Or External Document / Video URL (https://...)</label>
          <input type="url" id="res-url" class="form-control" placeholder="https://...">
        </div>

        <div id="lms-upload-progress-wrap" hidden style="margin-top:0.5rem;">
          <label for="lms-upload-progress" style="font-size:0.78rem; font-weight:700; display:block; margin-bottom:4px;">Uploading to Firebase Storage...</label>
          <progress id="lms-upload-progress" value="0" max="100" style="width:100%; height:10px;"></progress>
          <div id="lms-upload-status" role="status" aria-live="polite" style="font-size:0.75rem; color:#475569; margin-top:2px;"></div>
        </div>
      </form>
    `;

    UIService.openModal(
      "UPLOAD LEARNING RESOURCE",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Upload',
          className: 'btn-primary',
          onClick: async () => {
            const title = document.getElementById('res-title').value;
            const subjectId = document.getElementById('res-subject').value;
            const resourceType = document.getElementById('res-type').value;
            const description = document.getElementById('res-desc').value;
            const dueDate = document.getElementById('res-due-date').value;
            const extUrl = document.getElementById('res-url').value.trim();
            const fileInput = document.getElementById('res-file');
            const selectedFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

            const progWrap = document.getElementById('lms-upload-progress-wrap');
            const progEl = document.getElementById('lms-upload-progress');
            const statusEl = document.getElementById('lms-upload-status');

            try {
              let fileMeta = {
                fileName: `${title.replace(/\s+/g, '_')}.pdf`,
                fileUrl: extUrl || '#',
                storagePath: '',
                fileSize: 0,
                mimeType: ''
              };

              if (selectedFile) {
                if (progWrap) progWrap.hidden = false;
                if (statusEl) statusEl.textContent = 'Starting upload...';
                fileMeta = await LearningResourceService.uploadFileToStorage(selectedFile, {
                  subjectId,
                  onProgress: (pct) => {
                    if (progEl) progEl.value = pct;
                    if (statusEl) statusEl.textContent = `Uploaded ${pct}%`;
                  }
                });
              }

              const subMeta = (this.subjects || []).find(s => s.id === subjectId);
              await LearningResourceService.createResource({
                title,
                subjectId,
                resourceType,
                description,
                dueDate,
                semester: subMeta ? Number(subMeta.semester) : 2,
                department: subMeta ? (subMeta.department || '') : '',
                ...fileMeta
              });
              UIService.showToast("Learning resource metadata saved successfully!", "success");
              UIService.closeModal();
              this.loading = true;
              this.fetchData();
            } catch (err) {
              if (statusEl) statusEl.textContent = err.message || 'Upload failed';
              UIService.showToast(err.message, "danger");
            }
          }
        }
      ]
    );
  },

  async openEditModal(resourceId) {
    const res = await LearningResourceService.getResourceById(resourceId);
    if (!res) return;

    let subjects = this.subjects || [];
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const modalHtml = `
      <form id="edit-resource-form">
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Title</label>
          <input type="text" id="edit-res-title" class="form-control" value="${this._escapeHtml(res.title)}" required>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Subject</label>
          <select id="edit-res-subject" class="form-control">
            ${subjects.map(s => `
              <option value="${this._escapeHtml(s.id)}" ${s.id === res.subjectId ? 'selected' : ''}>${this._escapeHtml(s.name)} (${this._escapeHtml(s.code)})</option>
            `).join('')}
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Type</label>
          <select id="edit-res-type" class="form-control">
            <option value="NOTES" ${res.resourceType === 'NOTES' ? 'selected' : ''}>NOTES</option>
            <option value="BOOK" ${res.resourceType === 'BOOK' ? 'selected' : ''}>BOOK</option>
            <option value="ASSIGNMENT" ${res.resourceType === 'ASSIGNMENT' ? 'selected' : ''}>ASSIGNMENT</option>
            <option value="TUTE" ${res.resourceType === 'TUTE' ? 'selected' : ''}>TUTE</option>
            <option value="VIDEO" ${res.resourceType === 'VIDEO' ? 'selected' : ''}>VIDEO LECTURE</option>
            <option value="OTHER" ${res.resourceType === 'OTHER' ? 'selected' : ''}>OTHER</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Description</label>
          <textarea id="edit-res-desc" class="form-control" rows="3">${this._escapeHtml(res.description || '')}</textarea>
        </div>

        ${(typeof authService !== 'undefined' && authService.getCurrentUser() && authService.getCurrentUser().role === 'ADMIN') ? `
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Status</label>
          <select id="edit-res-status" class="form-control">
            <option value="ACTIVE" ${res.status === 'ACTIVE' ? 'selected' : ''}>Active</option>
            <option value="INACTIVE" ${res.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option>
          </select>
        </div>
        ` : ''}
      </form>
    `;

    UIService.openModal(
      "EDIT LEARNING RESOURCE",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: async () => {
            const title = document.getElementById('edit-res-title').value;
            const subjectId = document.getElementById('edit-res-subject').value;
            const resourceType = document.getElementById('edit-res-type').value;
            const description = document.getElementById('edit-res-desc').value;
            const status = document.getElementById('edit-res-status') ? document.getElementById('edit-res-status').value : res.status;

            try {
              await LearningResourceService.updateResource(resourceId, { title, subjectId, resourceType, description, status });
              UIService.showToast("Resource updated successfully!", "success");
              UIService.closeModal();
              this.loading = true;
              this.fetchData();
            } catch (err) {
              UIService.showToast(err.message, "danger");
            }
          }
        }
      ]
    );
  },

  deleteResource(id) {
    UIService.showConfirm("Delete Resource", "Are you sure you want to delete this resource material?", async () => {
      await LearningResourceService.deleteResource(id);
      UIService.showToast("Resource deleted.", "info");
      this.loading = true;
      this.fetchData();
    });
  },

  // --------------------------------------------------------------------------
  // LAZY-LOADING DATA FETCHERS (ZERO BULK DUMP ON COURSE LIST)
  // --------------------------------------------------------------------------
  async _loadSubjectResourcesIfNeeded(subjectId) {
    if (!subjectId || typeof LearningResourceService === 'undefined') return [];
    const cached = LearningResourceService.getCachedSubjectResources
      ? LearningResourceService.getCachedSubjectResources(subjectId)
      : null;
    if (cached) {
      this._subjectResourcesMap[subjectId] = cached;
      return cached;
    }
    this._courseLoading = true;
    App.renderCurrentView();
    try {
      const items = LearningResourceService.getResourcesBySubjectLazy
        ? await LearningResourceService.getResourcesBySubjectLazy(subjectId)
        : [];
      this._subjectResourcesMap[subjectId] = items;
      return items;
    } finally {
      this._courseLoading = false;
    }
  },

  async _ensureSectionResourcesLoaded() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || !user.role || user.role.toUpperCase() !== 'STUDENT') return;

    if (this.activeTab === 'LAB' || this.lmsSection === 'lab') {
      if (!this._labLoaded && typeof LearningResourceService !== 'undefined' && LearningResourceService.getLabResourcesLazy) {
        this._courseLoading = true;
        App.renderCurrentView();
        try {
          this._labResourcesList = await LearningResourceService.getLabResourcesLazy();
          this._labLoaded = true;
        } finally {
          this._courseLoading = false;
        }
      }
      return;
    }

    if (this.lmsSection === 'courses' && this.activeSubjectId) {
      await this._loadSubjectResourcesIfNeeded(this.activeSubjectId);
      return;
    }

    if (['materials', 'assignments', 'videos', 'quizzes'].includes(this.lmsSection)) {
      const student = this.students && this.students[0];
      if (!student) return;
      const scopedSubjects = this._getScopedStudentSubjects(student);
      const subIds = scopedSubjects.map(s => s.id).filter(Boolean);
      if (subIds.length === 0) {
        this.allResources = [];
        return;
      }
      if (typeof LearningResourceService !== 'undefined' && LearningResourceService.getResourcesForSubjectsLazy) {
        this._courseLoading = true;
        App.renderCurrentView();
        try {
          this.allResources = await LearningResourceService.getResourcesForSubjectsLazy(subIds, { limitPerChunk: 60 });
        } finally {
          this._courseLoading = false;
        }
      }
    }
  },

  async fetchData() {
    if (this._isFetching) return;
    this._isFetching = true;
    this.loading = true;
    this.error = null;

    if (this.initialized) {
      App.renderCurrentView();
    }

    try {
      const user = authService.getCurrentUser();

      const fetchPromise = (async () => {
        if (user && user.role && user.role.toUpperCase() === 'STUDENT') {
          let student = null;
          if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
            try {
              student = await studentService.resolveStudentProfile(user);
            } catch (e) {
              console.warn("Could not resolve student profile from service, using fallback.", e);
            }
          }
          if (!student) {
            student = {
              id: user.uid || user.id,
              name: user.name || user.displayName || 'Student',
              email: user.email,
              department: user.department || 'CSE',
              semester: user.semester || 1
            };
          }
          this.students = [student];

          // Fetch only lightweight department subject metadata
          this.subjects = [];
          if (typeof subjectService !== 'undefined') {
            const allSubjs = (subjectService.getSubjects && typeof subjectService.getSubjects === 'function') ? subjectService.getSubjects() : [];
            if (window.FirebaseService && window.FirebaseService.db) {
              try {
                const snap = await window.FirebaseService.db.collection('subjects')
                  .where('department', '==', student.department)
                  .get();
                this.subjects = snap.docs.map(d => ({ id: d.id, ...d.data() }));
              } catch (err) {
                this.subjects = allSubjs.filter(s => s.department === student.department);
              }
            }
            if (!this.subjects || this.subjects.length === 0) {
              this.subjects = allSubjs.filter(s => s.department === student.department);
            }
          }

          // Lazy-load ONLY what the currently visible LMS section needs (0 resources loaded for My Courses overview!)
          await this._ensureSectionResourcesLoaded();
        } else if (user && AuthorizationService.isAcademicStaff(user)) {
          if (typeof facultyService !== 'undefined') {
            if (window.FirebaseService && window.FirebaseService.db) {
              try {
                const snap = await window.FirebaseService.db.collection('faculties').where('email', '==', user.email).limit(1).get();
                this.faculty = snap.docs.map(d => ({ id: d.id, ...d.data() }));
              } catch (err) {
                this.faculty = facultyService.getFaculty ? facultyService.getFaculty() : [];
              }
            } else {
              this.faculty = facultyService.getFaculty ? facultyService.getFaculty() : [];
            }
          }

          if (typeof subjectService !== 'undefined') {
            this.subjects = subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : (subjectService.getSubjects ? subjectService.getSubjects() : []);
          }

          if (typeof assignmentService !== 'undefined') {
            const allAssignments = await assignmentService.getAssignments();
            this.assignments = allAssignments.filter(a => a.facultyId === (user.uid || user.id));
          }

          this.allResources = await LearningResourceService.getAllResources();
          this.myResources = this.allResources.filter(r => r.facultyId === (user.uid || user.id) || r.uploadedBy === user.email);
        } else {
          if (typeof subjectService !== 'undefined') {
            this.subjects = subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : (subjectService.getSubjects ? subjectService.getSubjects() : []);
          }
          this.allResources = await LearningResourceService.getAllResources();
        }
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);

      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      App.renderCurrentView();
    } catch (e) {
      console.error("DigitalLearningView fetchData Error:", e);
      this.error = "Unable to load learning resources. Please try again.";
      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      App.renderCurrentView();
    }
  },

  afterRender() {
    if (!this.initialized && !this._isFetching && !this.error) {
      this.fetchData();
      return;
    }
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role && user.role.toUpperCase() === 'STUDENT' && !this._courseLoading) {
      if (this.lmsSection === 'courses' && this.activeSubjectId && !this._subjectResourcesMap[this.activeSubjectId]) {
        this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
      } else if (['materials', 'assignments', 'videos', 'quizzes'].includes(this.lmsSection) && (!this.allResources || this.allResources.length === 0)) {
        // Avoid infinite loop: mark section attempted once per view/semester
        const attemptKey = `${this.lmsSection}:${this.selectedSemester}`;
        if (this._lastSectionAttempt !== attemptKey) {
          this._lastSectionAttempt = attemptKey;
          this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
        }
      } else if ((this.activeTab === 'LAB' || this.lmsSection === 'lab') && !this._labLoaded) {
        this._ensureSectionResourcesLoaded().then(() => App.renderCurrentView());
      }
    }
  }
};

window.DigitalLearningView = DigitalLearningView;
