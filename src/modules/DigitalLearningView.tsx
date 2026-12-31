import {Fragment} from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { router } from '../routing/router'
import { input, message } from './usePage'
import { useLayoutEffect } from 'react'
import { StudentAssignmentPanel, FacultyAssignmentReviewPanel } from './AssignmentSubmissionModal'

import type {Screen} from '../routing/router'
type PageInfo={total:number;totalPages:number;items:DocumentFields[];startIdx:number;endIdx:number}
function createLearning() {
 const refresh=()=>{if(model===workspace && router.currentView==='digital-learning')void router.renderCurrentView()}
 const model={
  activeSubjectId: null as string|null,
  activeFilterType: 'ALL',
  subjectFilter: 'ALL',
  dateFilter: 'ALL',
  sortOrder: 'NEWEST',
  searchRevision:0,
  searchQuery: '',
  pageSize: 12,
  currentPage: 1,
  loading: true,
  _courseLoading: false,
  error: null as string|null,
  subjects: [] as DocumentFields[],
  allResources: [] as DocumentFields[],
  _subjectResourcesMap: {} as Record<string,DocumentFields[]>,
  _lastSectionAttempt:"",
  searchTimer:undefined as number|undefined,
  timeout:undefined as number|undefined,
  _labResourcesList: [] as DocumentFields[],
  _labLoaded: false,
  faculty: [] as DocumentFields[],
  myResources: [] as DocumentFields[],
  assignments: [] as DocumentFields[],
  students: [] as DocumentFields[],
  selectedSemester: 'ALL',
  _studentSemInitialized: false,
  _isFetching: false,
  initialized: false,
  activeTab: 'FACULTY',
  lmsSection: 'courses',
  labSearchQuery: '',
  labCategoryFilter: 'ALL',
  _uploadProgress: 0,

  display(value:unknown) {return String(value??'')},

  _formatFileSize(bytes:unknown) {
    const n = Number(bytes || 0);
    if (!n || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  },

  configure(params:DocumentFields) {
    const user = authService.getCurrentUser();
    if (!user) return;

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

  },

  content() {
    const user=authService.getCurrentUser()
    if(!user)return null
    if (!this.initialized) {
      return (<><div style={{padding: "3rem", textAlign: "center"}}>
                <div className="spinner" style={{border: "4px solid #F1F5F9", borderTop: "4px solid var(--color-primary)", borderRadius: "50%", width: "40px", height: "40px", animation: "spin 1s linear infinite", margin: "0 auto"}}></div>
                <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading courses &amp; learning workspace...</p>
              </div></>);
    }

    if (this.error) {
      return (<><div style={{padding: "3rem", textAlign: "center", color: "var(--color-danger)"}}>
                <Icon name="alert-circle" style={{width: "48px", height: "48px", marginBottom: "1rem", color: "var(--color-danger)"}} />
                <p>{this.display(this.error)}</p>
                <button type="button" className="btn-primary" style={{marginTop: "1rem", marginLeft: "auto", marginRight: "auto"}} data-action="DigitalLearningView.fetchData" onClick={() => { this.fetchData() }}>Try Again</button>
              </div></>);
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
  _applyResourceFilters(list:DocumentFields[], subjectsList:DocumentFields[] = []) {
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

  _paginateList(list:DocumentFields[]) {
    const total = list.length;
    const size = Math.max(1, this.pageSize || 12);
    const totalPages = Math.max(1, Math.ceil(total / size));
    if (this.currentPage > totalPages) this.currentPage = totalPages;
    if (this.currentPage < 1) this.currentPage = 1;
    const startIdx = (this.currentPage - 1) * size;
    const items = list.slice(startIdx, startIdx + size);
    return { items, total, totalPages, startIdx, endIdx: startIdx + items.length };
  },

  _renderPaginationHtml(pageInfo:PageInfo) {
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

    return (<><nav className="stu-pagination-bar" aria-label="Resource pagination">
        <span style={{fontSize: "0.82rem", fontWeight: "600", color: "#475569"}}>
          Showing <strong>{startIdx + 1}–{endIdx}</strong> of <strong>{total}</strong> resources
        </span>
        <div className="stu-pagination-pages">
          <button type="button" className="stu-page-btn" disabled={(cur <= 1)} data-action="DigitalLearningView.goToPage" onClick={() => { this.goToPage(cur - 1) }}>Prev</button>
          {pages.map((p,index) => p === '...'
            ? (<Fragment key={index}><span style={{padding: "0 4px", color: "#64748B"}}>…</span></Fragment>)
            : (<Fragment key={index}><button type="button" className="stu-page-btn" aria-current={p === cur ? 'page' : undefined} data-action="DigitalLearningView.goToPage" onClick={() => { this.goToPage(p) }}>{p}</button></Fragment>)
          )}
          <button type="button" className="stu-page-btn" disabled={(cur >= totalPages)} data-action="DigitalLearningView.goToPage" onClick={() => { this.goToPage(cur + 1) }}>Next</button>
        </div>
      </nav></>);
  },

  _renderFilterBarHtml({ placeholder = 'Search books, notes, topics, or file names...', showSubjectFilter = false, showTypeFilter = false, subjects = Array<DocumentFields>(), typeOptions = Array<{label:string;value:string}>() } = {}) {
    const hasFilters = Boolean(this.searchQuery || (this.activeFilterType && this.activeFilterType !== 'ALL') || (this.subjectFilter && this.subjectFilter !== 'ALL') || (this.dateFilter && this.dateFilter !== 'ALL') || (this.sortOrder && this.sortOrder !== 'NEWEST'));
    return (<><search className="stu-lms-filter-bar" aria-label="Filter study materials">
        <div className="search-box">
          <Icon name="search" aria-hidden="true" />
          <input
            type="search"
            id="lms-resource-search"
            className="search-input"
            placeholder={this.display(placeholder)}
            key={this.searchRevision} defaultValue={this.display(this.searchQuery || '')}
            onInput={event => { this.handleSearch(event.currentTarget.value) }}
           />
        </div>
        {showSubjectFilter ? (<><select className="form-control" aria-label="Filter by subject" value={this.subjectFilter} onChange={event => { this.filterBySubject(event.currentTarget.value) }}>
            <option value="ALL" >All Subjects</option>
            {subjects.map(s => (<Fragment key={s.id}><option value={this.display(s.id)} >{this.display(s.code || s.name)}</option></Fragment>))}
          </select></>) : ''}
        {showTypeFilter ? (<><select className="form-control" aria-label="Filter by resource type" value={this.activeFilterType} onChange={event => { this.filterCategory(event.currentTarget.value) }}>
            <option value="ALL" >All Types</option>
            {typeOptions.map(opt => (<Fragment key={opt.value}><option value={this.display(opt.value)} >{this.display(opt.label)}</option></Fragment>))}
          </select></>) : ''}
        <select className="form-control" aria-label="Filter by upload date" value={this.dateFilter} onChange={event => { this.filterDate(event.currentTarget.value) }}>
          <option value="ALL" >Any Upload Date</option>
          <option value="7D" >Last 7 Days</option>
          <option value="30D" >Last 30 Days</option>
          <option value="90D" >Last 90 Days</option>
        </select>
        <select className="form-control" aria-label="Sort resources" value={this.sortOrder} onChange={event => { this.changeSort(event.currentTarget.value) }}>
          <option value="NEWEST" >Newest First</option>
          <option value="OLDEST" >Oldest First</option>
          <option value="TITLE_ASC" >Title A–Z</option>
        </select>
        {hasFilters ? (<><button type="button" className="btn-secondary btn-sm" data-action="DigitalLearningView.resetAllFilters" onClick={() => { this.resetAllFilters() }}>Reset</button></>) : ''}
      </search></>);
  },

  // --------------------------------------------------------------------------
  // STUDENT VIEW
  // --------------------------------------------------------------------------
  _getScopedStudentSubjects(student:DocumentFields) {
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

  renderStudentView(user:Actor) {
    if (!this.students || this.students.length === 0) {
      return (<><div style={{padding: "3rem", textAlign: "center", color: "var(--color-danger)"}}>
                <Icon name="alert-circle" style={{width: "48px", height: "48px", marginBottom: "1rem", color: "var(--color-danger)"}} />
                <p>Student profile could not be loaded. Please try refreshing.</p>
                <button type="button" className="btn-primary" style={{marginTop: "1rem", marginLeft: "auto", marginRight: "auto"}} data-action="DigitalLearningView.fetchData" onClick={() => { this.fetchData() }}>Try Again</button>
              </div></>);
    }

    const student = this.students.find(s => s.email === user.email || s.userId === user.uid) || this.students[0];
    const studentSem = Number(student.currentSemester || student.semester) || 1;
    const subjects = this._getScopedStudentSubjects(student);

    this.activeTab = this.activeTab || 'FACULTY';
    this.lmsSection = this.lmsSection || (this.activeTab === 'LAB' ? 'lab' : 'courses');

    const semOptions = [];
    for (let s = 1; s <= Math.max(studentSem, 8); s++) {
      semOptions.push((<option key={s} value={s} >Semester {s}{s === studentSem ? ' (Current)' : ''}</option>));
    }
    const isHistoricalLms = this.selectedSemester !== 'ALL' && Number(this.selectedSemester) < studentSem;
    const reviewedSet = (typeof LearningResourceService !== 'undefined' && LearningResourceService.getReviewedResourceIds)
      ? LearningResourceService.getReviewedResourceIds(user)
      : new Set<string>();

    const headerAndTabsHtml = (<><div className="page-header" style={{marginBottom: "12px"}}>
        <div>
          <h1 style={{margin: "0 0 2px", fontSize: "1.45rem"}}>MY COURSES &amp; STUDY MATERIALS</h1>
          <p style={{margin: "0", fontSize: "0.86rem"}}>
            Lazy-loaded, paginated course resources organized by semester and subject.
            {isHistoricalLms ? (<><span className="status-badge active" style={{marginLeft: "6px"}}>Historical Semester (Read-Only)</span></>) : ''}
          </p>
        </div>
        <select className="form-control" aria-label="Filter learning resources by semester" value={this.selectedSemester} onChange={event => { this.selectStudentSemester(event.currentTarget.value) }} style={{minWidth: "170px", fontWeight: "600"}}>
          {semOptions}
          <option value="ALL" >All Semesters</option>
        </select>
      </div>
      <div className="stu-lms-subtabs" role="group" aria-label="Learning Space sections">
        <button type="button" className="stu-lms-subtab" aria-pressed={this.lmsSection === 'courses' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('courses') }}>
          <Icon name="book-open" style={{width: "15px", height: "15px"}} aria-hidden="true" /> My Courses
        </button>
        <button type="button" className="stu-lms-subtab" aria-pressed={this.lmsSection === 'materials' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('materials') }}>
          <Icon name="file-text" style={{width: "15px", height: "15px"}} aria-hidden="true" /> Books &amp; Notes
        </button>
        <button type="button" className="stu-lms-subtab" aria-pressed={this.lmsSection === 'assignments' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('assignments') }}>
          <Icon name="clipboard-list" style={{width: "15px", height: "15px"}} aria-hidden="true" /> Assignments
        </button>
        <button type="button" className="stu-lms-subtab" aria-pressed={this.lmsSection === 'videos' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('videos') }}>
          <Icon name="play-circle" style={{width: "15px", height: "15px"}} aria-hidden="true" /> Video Lectures
        </button>
        <button type="button" className="stu-lms-subtab" aria-pressed={this.lmsSection === 'quizzes' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('quizzes') }}>
          <Icon name="help-circle" style={{width: "15px", height: "15px"}} aria-hidden="true" /> Quizzes
        </button>
        <button type="button" className="stu-lms-subtab" aria-pressed={this.activeTab === 'LAB' || this.lmsSection === 'lab' ? 'true' : 'false'} data-action="DigitalLearningView.switchLmsSection" onClick={() => { this.switchLmsSection('lab') }}>
          <Icon name="flask-conical" style={{width: "15px", height: "15px"}} aria-hidden="true" /> Lab Resources
        </button>
      </div></>);

    let bodyHtml:React.ReactNode = '';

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

      bodyHtml = (<><search className="stu-lms-filter-bar" aria-label="Filter lab resources">
          <div className="search-box">
            <Icon name="search" aria-hidden="true" />
            <input type="search" className="search-input" placeholder="Search lab manuals or laboratory..." defaultValue={this.display(this.labSearchQuery)} onInput={event => { this.handleLabSearch(event.currentTarget.value) }} />
          </div>
          <select className="form-control" aria-label="Filter by lab category" value={this.labCategoryFilter} onChange={event => { this.filterLabCategory(event.currentTarget.value) }}>
            <option value="ALL">All Lab Categories</option>
            {labCategories.map(c => (<Fragment key={c}><option value={c} >{c}</option></Fragment>))}
          </select>
        </search>
        {this._courseLoading ? (<><div className="stu-state-box">Loading laboratory resources...</div></>) : (pageInfo.total === 0 ? (<><div className="stu-state-box">No laboratory learning materials match your current filters.</div></>) : (<><div className="stu-materials-grid">
            {pageInfo.items.map(r => <Fragment key={r.id}>{this.renderLabResourceCard(r, reviewedSet)}</Fragment>)}
          </div>
          {this._renderPaginationHtml(pageInfo)}</>))}</>);
      return <>{headerAndTabsHtml}{bodyHtml}</>;
    }

    // 2. SINGLE OPENED SUBJECT (TRUE LAZY LOAD + 12-ITEM PAGINATION)
    if (this.lmsSection === 'courses' && this.activeSubjectId) {
      const selectedSubject = subjects.find(s => s.id === this.activeSubjectId) || (this.subjects || []).find(s => s.id === this.activeSubjectId);
      if (selectedSubject) {
        const subjectResources = this._subjectResourcesMap[selectedSubject.id]
          || (this.allResources || []).filter(r => r && r.subjectId === selectedSubject.id && r.status === 'ACTIVE');
        const filtered = this._applyResourceFilters(subjectResources, subjects);
        const pageInfo = this._paginateList(filtered);

        bodyHtml = (<><div className="stu-panel" style={{marginBottom: "12px", padding: "12px 16px"}}>
            <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px"}}>
              <div>
                <button type="button" className="btn-secondary btn-sm" data-action="DigitalLearningView.clearSubject" onClick={() => { this.clearSubject() }} style={{marginBottom: "6px"}}>
                  <Icon name="arrow-left" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Back to My Courses
                </button>
                <h2 style={{margin: "0", fontSize: "1.2rem", color: "#071D49"}}>{this.display(selectedSubject.name)} ({this.display(selectedSubject.code || 'SUB')})</h2>
                <p style={{margin: "2px 0 0", fontSize: "0.84rem", color: "#64748B"}}>
                  Semester {this.display(selectedSubject.semester || '—')} · {this.display(selectedSubject.department || 'CSE')} · Credits: {this.display(selectedSubject.credits || 4)}
                </p>
              </div>
              <span className="status-badge active">{filtered.length} Matching ({subjectResources.length} Total)</span>
            </div>
          </div>

          {this._renderFilterBarHtml({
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

          {this._courseLoading ? (<><div className="stu-state-box">Loading resources for {this.display(selectedSubject.name)}...</div></>) : (pageInfo.total === 0 ? (<><div className="stu-state-box">No resources uploaded or matching filters for this course yet.</div></>) : (<><div className="stu-materials-grid">
              {pageInfo.items.map(r => <Fragment key={r.id}>{this.renderResourceCard(r, subjects, reviewedSet)}</Fragment>)}
            </div>
            {this._renderPaginationHtml(pageInfo)}</>))}</>);
        return <>{headerAndTabsHtml}{bodyHtml}</>;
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

      bodyHtml = <>
        {this.lmsSection === 'assignments' ? (
          <div style={{background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "10px", padding: "0.7rem 1rem", marginBottom: "1rem", fontSize: "0.82rem", color: "#1E40AF"}}>
            <strong>Assignment Submissions Active:</strong> Click <strong>Submit / View</strong> on any assignment to submit text or an HTTPS attachment link (PDF/DOCX/image metadata), view version history, and read published faculty feedback. Binary uploads require Blaze Cloud Storage or R2.
          </div>
        ) : ''}
        {this._renderFilterBarHtml({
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
        {this._courseLoading ? <div className="stu-state-box">Loading semester materials...</div> : pageInfo.total === 0 ?
          <div className="stu-state-box">
            <h2 style={{fontSize:"1.08rem",fontWeight:"700",color:"#071D49",margin:"0 0 4px"}}>{emptyTitle}</h2>
            <p style={{margin:0,fontSize:"0.86rem"}}>Try clearing filters or switching to another semester.</p>
          </div> :
          <>
            <div className="stu-materials-grid">
              {pageInfo.items.map(r => <Fragment key={r.id}>{this.renderResourceCard(r, subjects, reviewedSet)}</Fragment>)}
            </div>
            {this._renderPaginationHtml(pageInfo)}
          </>}
      </>;
      return <>{headerAndTabsHtml}{bodyHtml}</>;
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

    bodyHtml = (<><search className="stu-lms-filter-bar" aria-label="Search enrolled courses">
        <div className="search-box">
          <Icon name="search" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder="Filter courses by subject name or code..."
            key={this.searchRevision} defaultValue={this.display(this.searchQuery || '')}
            onInput={event => { this.handleSearch(event.currentTarget.value) }}
           />
        </div>
        {this.searchQuery ? (<><button type="button" className="btn-secondary btn-sm" data-action="DigitalLearningView.handleSearch" onClick={() => { this.handleSearch('') }}>Clear</button></>) : ''}
      </search>

      {coursePage.total === 0 ? (<><div className="stu-state-box">No courses found for this semester and department.</div></>) : (<><div className="stu-courses-grid">
          {coursePage.items.map(sub => {
            const cachedList = this._subjectResourcesMap[sub.id]
              || (typeof LearningResourceService !== 'undefined' && LearningResourceService.getCachedSubjectResources
                ? LearningResourceService.getCachedSubjectResources(sub.id)
                : null);
            const countText = Array.isArray(cachedList)
              ? `${cachedList.length} Resources (Cached)`
              : 'Click to lazy-load resources';

            return (<Fragment key={sub.id}><article className="stu-course-card">
                <div>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px"}}>
                    <span className="stu-file-badge">{this.display(sub.code || 'SUB')}</span>
                    <span style={{fontSize: "0.75rem", fontWeight: "600", color: "#64748B"}}>Sem {this.display(sub.semester || '—')}</span>
                  </div>
                  <h3 style={{margin: "0 0 4px", fontSize: "0.98rem", fontWeight: "800", color: "#071D49"}}>{this.display(sub.name || 'Course')}</h3>
                  <div style={{fontSize: "0.77rem", color: "#0F766E", fontWeight: "700"}}>{countText}</div>
                </div>
                <button type="button" className="btn-primary btn-sm" style={{width: "100%", justifyContent: "center"}} data-action="DigitalLearningView.openSubject" onClick={() => { this.openSubject(this.display(sub.id)) }}>
                  <Icon name="book-open" style={{width: "15px", height: "15px"}} aria-hidden="true" />
                  <span>Open Course</span>
                </button>
              </article></Fragment>);
          })}
        </div>
        {this._renderPaginationHtml(coursePage)}</>)}</>);

    return <>{headerAndTabsHtml}{bodyHtml}</>;
  },

  renderLabResourceCard(resource:DocumentFields, reviewedSet:ReadonlySet<unknown> = new Set<string>()) {
    const isReviewed = reviewedSet.has(resource.id);
    const sizeText = this._formatFileSize(resource.fileSize);
    return (<><div className="resource-card stu-material-card">
        <div>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", marginBottom: "0.4rem"}}>
            <span className="stu-file-badge">{this.display(resource.resourceType || 'LAB')}</span>
            <span style={{fontSize: "0.74rem", color: "#64748B"}}>{this.display(resource.uploadedAt || '')}</span>
          </div>
          {resource.laboratoryName ? (<><div style={{fontSize: "0.74rem", color: "#0F766E", fontWeight: "700", marginBottom: "3px"}}>{this.display(resource.laboratoryName)}</div></>) : ''}
          <h4 style={{fontSize: "0.94rem", fontWeight: "700", color: "#071D49", margin: "0 0 4px"}}>{this.display(resource.title || 'Lab Resource')}</h4>
          <p style={{fontSize: "0.8rem", color: "#475569", lineHeight: "1.4", margin: "0 0 6px"}}>{this.display(resource.description || 'No description provided.')}</p>
          {sizeText ? (<><div style={{fontSize: "0.72rem", color: "#64748B"}}>Size: {this.display(sizeText)}</div></>) : ''}
        </div>
        <div style={{borderTop: "1px solid #F1F5F9", paddingTop: "8px", display: "flex", gap: "6px", flexWrap: "wrap"}}>
          <button type="button" className="btn-secondary btn-sm" style={{flex: "1", justifyContent: "center"}} data-action="DigitalLearningView.openResourceModal" onClick={() => { this.openResourceModal(this.display(resource.id)) }}>Open</button>
          <button type="button" className="btn-primary btn-sm" style={{flex: "1", justifyContent: "center"}} data-action="DigitalLearningView.downloadResource" onClick={() => { this.downloadResource(this.display(resource.id)) }}>Download</button>
          <button type="button" className="btn-secondary btn-sm" data-action="DigitalLearningView.toggleReviewed" onClick={() => { this.toggleReviewed(this.display(resource.id)) }} aria-pressed={isReviewed ? 'true' : 'false'} title="Mark learning progress">
            {isReviewed ? 'Reviewed ✓' : 'Mark Done'}
          </button>
        </div>
      </div></>);
  },

  renderResourceCard(resource:DocumentFields, subjectList:DocumentFields[]|null = null, reviewedSet:ReadonlySet<unknown> = new Set<string>()) {
    const subs = subjectList || this.subjects || [];
    const sub = subs.find(s => s.id === resource.subjectId);
    const fileStr = String(resource.fileName || '').toLowerCase();
    const isReviewed = reviewedSet.has(resource.id);
    const sizeText = this._formatFileSize(resource.fileSize);
    let fileIcon = 'file-text';
    if (fileStr.endsWith('.ppt') || fileStr.endsWith('.pptx')) fileIcon = 'presentation';
    else if (resource.resourceType === 'VIDEO' || fileStr.endsWith('.mp4') || fileStr.endsWith('.webm')) fileIcon = 'play-circle';
    else if (String(resource.fileUrl || resource.url || '').startsWith('http')) fileIcon = 'external-link';

    return (<><article className="resource-card stu-material-card">
        <div>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", marginBottom: "0.4rem"}}>
            <span className="stu-file-badge">
              <Icon name={fileIcon} style={{width: "12px", height: "12px"}} aria-hidden="true" />
              {this.display(resource.resourceType || 'FILE')}
            </span>
            <span style={{fontSize: "0.74rem", color: "#64748B"}}>{this.display(resource.uploadedAt || '')}</span>
          </div>
          {sub ? (<><div style={{fontSize: "0.74rem", color: "#0F766E", fontWeight: "700", marginBottom: "2px"}}>{this.display(sub.name)} ({this.display(sub.code || '')})</div></>) : ''}
          <h4 style={{fontSize: "0.94rem", fontWeight: "700", color: "#071D49", margin: "0 0 4px"}}>{this.display(resource.title || 'Learning Resource')}</h4>
          <p style={{fontSize: "0.8rem", color: "#475569", lineHeight: "1.4", margin: "0 0 6px"}}>{this.display(resource.description || 'No description provided.')}</p>
          {(sizeText || resource.dueDate) ? (<><div style={{fontSize: "0.72rem", color: "#64748B", display: "flex", gap: "8px", flexWrap: "wrap"}}>
              {sizeText ? (<><span>{this.display(sizeText)}</span></>) : ''}
              {resource.dueDate ? (<><span style={{color: "#B45309", fontWeight: "700"}}>Due: {this.display(String(resource.dueDate).split('T')[0])}</span></>) : ''}
            </div></>) : ''}
        </div>

        <div style={{borderTop: "1px solid #F1F5F9", paddingTop: "8px", display: "flex", gap: "6px", flexWrap: "wrap"}}>
          <button type="button" className="btn-secondary btn-sm" style={{flex: "1", justifyContent: "center"}} data-action="DigitalLearningView.openResourceModal" onClick={() => { this.openResourceModal(this.display(resource.id)) }}>
            <Icon name="eye" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Open
          </button>
          <button type="button" className="btn-primary btn-sm" style={{flex: "1", justifyContent: "center"}} data-action="DigitalLearningView.downloadResource" onClick={() => { this.downloadResource(this.display(resource.id)) }}>
            <Icon name="download" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Download
          </button>
          {resource.resourceType === 'ASSIGNMENT' ? (
            <button type="button" className="btn-primary btn-sm" style={{width: "100%", justifyContent: "center"}} onClick={() => { this.openAssignmentSubmissionModal(resource) }}>
              <Icon name="send" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Submit / View Work
            </button>
          ) : (
            <button type="button" className="btn-secondary btn-sm" data-action="DigitalLearningView.toggleReviewed" onClick={() => { this.toggleReviewed(this.display(resource.id)) }} aria-pressed={isReviewed ? 'true' : 'false'}>
              {isReviewed ? 'Reviewed ✓' : 'Mark Done'}
            </button>
          )}
        </div>
      </article></>);
  },

  // --------------------------------------------------------------------------
  // FACULTY & ADMIN VIEWS (PRESERVED)
  // --------------------------------------------------------------------------
  renderFacultyView(_user:Actor) {
    const assignments = this.assignments || [];
    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const myResources = this.myResources || [];

    return (<><div className="page-header" style={{display: "flex", alignItems: "center", justifyContent: "space-between"}}>
        <div>
          <h1>DIGITAL LEARNING MANAGEMENT</h1>
          <p>Upload and manage academic resources for your assigned subjects.</p>
        </div>
        <button type="button" className="btn-primary" data-action="DigitalLearningView.openUploadModal" onClick={() => { this.openUploadModal() }}>
          <Icon name="upload-cloud" /> Upload Resource
        </button>
      </div>

      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header">
          <h3 className="card-title"><Icon name="book-open" /> My Assigned Subjects</h3>
        </div>
        <div className="my-subjects-grid" style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "1rem"}}>
          {assignments.length === 0 ? (<><p style={{color: "var(--color-text-muted)"}}>No subjects assigned yet.</p></>) : assignments.map(asgn => {
            const sub = subjects.find(s => s.id === asgn.subjectId);
            const count = myResources.filter(r => r.subjectId === asgn.subjectId).length;
            return (<Fragment key={asgn.id}><div style={{background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "8px", padding: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between"}}>
                <div>
                  <h4 style={{fontSize: "0.95rem", fontWeight: "700", margin: "0"}}>{this.display(sub ? sub.name : asgn.subjectId)}</h4>
                  <span style={{fontSize: "0.8rem", color: "var(--color-text-muted)"}}>{this.display(sub ? sub.code : '')} | {count} Resources</span>
                </div>
                <button type="button" className="btn-secondary" data-action="DigitalLearningView.openUploadModal" onClick={() => { this.openUploadModal(this.display(asgn.subjectId)) }}>
                  + Upload
                </button>
              </div></Fragment>);
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="file-text" /> My Uploaded Resources ({myResources.length})</h3>
        </div>

        {myResources.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            No learning resources uploaded yet. Click <strong>Upload Resource</strong> above to get started.
          </div></>) : (<><div className="table-responsive">
            <table className="data-table">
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
                {myResources.map(r => {
                  const sub = subjects.find(s => s.id === r.subjectId);
                  return (<Fragment key={r.id}><tr>
                      <td><strong>{this.display(r.title)}</strong></td>
                      <td>{this.display(sub ? sub.name : r.subjectId)}</td>
                      <td><span className="status-badge">{this.display(r.resourceType)}</span></td>
                      <td><code>{this.display(r.fileName)}</code></td>
                      <td>{this.display(r.uploadedAt)}</td>
                      <td><span className="status-badge">{this.display(r.status)}</span></td>
                      <td>
                        {r.resourceType === 'ASSIGNMENT' ? (
                          <button type="button" className="btn-xs btn-primary" style={{marginRight: "4px"}} onClick={() => { this.openFacultyAssignmentReview(r) }}>Review</button>
                        ) : null}
                        <button type="button" className="btn-icon" aria-label="Edit resource" title="Edit" data-action="DigitalLearningView.openEditModal" onClick={() => { this.openEditModal(this.display(r.id)) }}><Icon name="edit-2" aria-hidden="true" /></button>
                        <button type="button" className="btn-icon" style={{color: "var(--color-danger)"}} aria-label="Delete resource" title="Delete" data-action="DigitalLearningView.deleteResource" onClick={() => { this.deleteResource(this.display(r.id)) }}><Icon name="trash-2" aria-hidden="true" /></button>
                      </td>
                    </tr></Fragment>);
                })}
              </tbody>
            </table>
          </div></>)}
      </div></>);
  },

  renderAdminView(_user:Actor) {
    const resources = this.allResources || [];
    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }

    return (<><div className="page-header" style={{display: "flex", alignItems: "center", justifyContent: "space-between"}}>
        <div>
          <h1>LEARNING RESOURCE MANAGEMENT</h1>
          <p>Global oversight of digital notes, assignments, tutorial sheets, and references across all departments.</p>
        </div>
        <button type="button" className="btn-primary" data-action="DigitalLearningView.openUploadModal" onClick={() => { this.openUploadModal() }}>
          <Icon name="plus-circle" /> Add Resource
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="database" /> All Digital Resources ({resources.length})</h3>
        </div>

        <div className="table-responsive">
          <table className="data-table">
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
              {resources.map(r => {
                const sub = subjects.find(s => s.id === r.subjectId);
                return (<Fragment key={r.id}><tr>
                    <td><strong>{this.display(r.title)}</strong></td>
                    <td>{this.display(sub ? sub.name : r.subjectId)} <br /><small style={{color: "var(--color-text-muted)"}}>{r.laboratoryName ? 'Lab: ' + this.display(r.laboratoryName) : ''}</small></td>
                    <td><span className="status-badge active">{this.display(r.resourceType)}</span></td>
                    <td><code>{this.display(r.fileName)}</code></td>
                    <td>
                      <small>{this.display(r.uploadedBy || r.facultyId || 'Admin')}</small><br />
                      <small style={{color: "var(--color-text-muted)"}}>{this.display(r.uploadedAt || '')}</small>
                    </td>
                    <td><span className="status-badge">{this.display(r.status)}</span></td>
                    <td>
                      <button type="button" className="btn-icon" aria-label="Edit resource" title="Edit" data-action="DigitalLearningView.openEditModal" onClick={() => { this.openEditModal(this.display(r.id)) }}><Icon name="edit-2" aria-hidden="true" /></button>
                      <button type="button" className="btn-icon" style={{color: "var(--color-danger)"}} aria-label="Delete resource" title="Delete" data-action="DigitalLearningView.deleteResource" onClick={() => { this.deleteResource(this.display(r.id)) }}><Icon name="trash-2" aria-hidden="true" /></button>
                    </td>
                  </tr></Fragment>);
              })}
            </tbody>
          </table>
        </div>
      </div></>);
  },

  // --------------------------------------------------------------------------
  // NAVIGATION, FILTERING & PAGINATION CONTROLLERS
  // --------------------------------------------------------------------------
  switchTab(tabId:string) {
    this.activeTab = tabId;
    this.lmsSection = tabId === 'LAB' ? 'lab' : 'courses';
    this.currentPage = 1;
    this._ensureSectionResourcesLoaded().then(() => refresh());
  },

  switchLmsSection(section:string) {
    this.lmsSection = section;
    this.activeTab = section === 'lab' ? 'LAB' : 'FACULTY';
    this.currentPage = 1;
    if (section !== 'courses') {
      this.activeSubjectId = null;
    }
    if (router.openStudentLmsSection) {
      const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
      if (user && user.role === 'STUDENT') {
        router.openStudentLmsSection(section, section === 'courses' && this.activeSubjectId ? { subjectId: this.activeSubjectId } : {});
        return;
      }
    }
    this._ensureSectionResourcesLoaded().then(() => refresh());
  },

  async openSubject(subjectId:string) {
    this.activeSubjectId = subjectId;
    this.currentPage = 1;
    await this._loadSubjectResourcesIfNeeded(subjectId);
    refresh();
  },

  clearSubject() {
    this.activeSubjectId = null;
    this.currentPage = 1;
    refresh();
  },

  filterCategory(type:string) {
    this.activeFilterType = type || 'ALL';
    this.currentPage = 1;
    refresh();
  },

  filterBySubject(subjectId:string) {
    this.subjectFilter = subjectId || 'ALL';
    this.currentPage = 1;
    refresh();
  },

  filterDate(range:string) {
    this.dateFilter = range || 'ALL';
    this.currentPage = 1;
    refresh();
  },

  changeSort(order:string) {
    this.sortOrder = order || 'NEWEST';
    this.currentPage = 1;
    refresh();
  },

  resetAllFilters() {
    this.searchRevision++
    this.searchQuery = '';
    this.activeFilterType = 'ALL';
    this.subjectFilter = 'ALL';
    this.dateFilter = 'ALL';
    this.sortOrder = 'NEWEST';
    this.currentPage = 1;
    refresh();
  },

  goToPage(page:string|number) {
    this.currentPage = Math.max(1, Number(page) || 1);
    refresh();
  },

  handleLabSearch(val:string) {
    this.labSearchQuery = val;
    this.currentPage = 1;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => refresh(), 220);
  },

  filterLabCategory(val:string) {
    this.labCategoryFilter = val;
    this.currentPage = 1;
    refresh();
  },

  handleSearch(val:string) {
    if(!val)this.searchRevision++
    this.searchQuery = val;
    this.currentPage = 1;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => refresh(), 220);
  },

  selectStudentSemester(sem:string) {
    this._studentSemInitialized = true;
    this.selectedSemester = sem || 'ALL';
    this.activeSubjectId = null;
    this.subjectFilter = 'ALL';
    this.currentPage = 1;
    this._ensureSectionResourcesLoaded().then(() => refresh());
  },

  filterSemester(val:string) {
    this.selectStudentSemester(val);
  },

  toggleReviewed(resourceId:string) {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user || typeof LearningResourceService === 'undefined') return;
    const nowReviewed = LearningResourceService.toggleResourceReviewed(resourceId, user);
    UIService.showToast(nowReviewed ? 'Marked as reviewed in Learning Progress.' : 'Unmarked from Learning Progress.', 'info');
    refresh();
  },

  openAssignmentSubmissionModal(assignment: DocumentFields) {
    openReactModal(
      `ASSIGNMENT — ${this.display(assignment.title || 'Submission')}`,
      <StudentAssignmentPanel assignment={assignment} onClose={() => UIService.closeModal()} />,
      []
    );
  },

  openFacultyAssignmentReview(assignment: DocumentFields) {
    openReactModal(
      `SUBMISSIONS — ${this.display(assignment.title || 'Review')}`,
      <FacultyAssignmentReviewPanel assignment={assignment} onClose={() => UIService.closeModal()} />,
      []
    );
  },

  async openResourceModal(resourceId:string) {
    const origin=router.currentView
    const res = await LearningResourceService.getResourceById(resourceId);
    if(this!==workspace || origin!==router.currentView)return
    if (!res) return;
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role === 'STUDENT' && LearningResourceService.toggleResourceReviewed) {
      LearningResourceService.toggleResourceReviewed(resourceId, user, true);
    }

    const sizeText = this._formatFileSize(res.fileSize);
    openReactModal(
      this.display(res.title || 'Learning Resource'),
      (<><div style={{lineHeight: "1.6"}}>
          <p><strong>Resource Type:</strong> {this.display(res.resourceType)}</p>
          <p><strong>File Name:</strong> <code>{this.display(res.fileName)}</code>{sizeText ? ` (${this.display(sizeText)})` : ''}</p>
          <p><strong>Description:</strong></p>
          <div style={{background: "#F8FAFC", padding: "0.75rem", borderRadius: "6px", fontSize: "0.9rem"}}>
            {this.display(res.description || 'No additional details provided.')}
          </div>
          <p style={{marginTop: "1rem", fontSize: "0.8rem", color: "var(--color-text-muted)"}}>Uploaded on: {this.display(res.uploadedAt || '—')}</p>
        </div></>),
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Open / Download', className: 'btn-primary', onClick: async () => { UIService.closeModal(); this.downloadResource(resourceId); } }
      ]
    );
  },

  async downloadResource(resourceId:string) {
    const origin=router.currentView
    const res = await LearningResourceService.getResourceById(resourceId);
    if(this!==workspace || origin!==router.currentView)return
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
    const modalHtml = (<><form id="upload-resource-form">
        <div className="form-group" style={{marginBottom: "0.85rem"}}>
          <label className="form-label" htmlFor="res-title">Resource Title <span style={{color: "red"}}>*</span></label>
          <input type="text" id="res-title" className="form-control" placeholder="e.g. Unit 1 Notes" required />
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "0.85rem"}}>
          <div className="form-group">
            <label className="form-label" htmlFor="res-subject">Subject <span style={{color: "red"}}>*</span></label>
            <select defaultValue={presetSubjectId} id="res-subject" className="form-control" required>
              {subjects.map(s => (<Fragment key={s.id}><option value={this.display(s.id)} >{this.display(s.name)} ({this.display(s.code)})</option></Fragment>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="res-type">Resource Type <span style={{color: "red"}}>*</span></label>
            <select id="res-type" className="form-control" required>
              <option value="NOTES">NOTES</option>
              <option value="BOOK">BOOK</option>
              <option value="ASSIGNMENT">ASSIGNMENT</option>
              <option value="TUTE">TUTE</option>
              <option value="VIDEO">VIDEO LECTURE</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{marginBottom: "0.85rem"}}>
          <label className="form-label" htmlFor="res-desc">Description</label>
          <textarea id="res-desc" className="form-control" rows={2} placeholder="Brief summary of topic covered..."></textarea>
        </div>

        <div className="form-group" style={{marginBottom: "0.85rem"}}>
          <label className="form-label" htmlFor="res-due-date">Due Date (Optional, for Assignments)</label>
          <input type="date" id="res-due-date" className="form-control" />
        </div>

        <div className="form-group" style={{marginBottom: "0.85rem"}}>
          <label className="form-label" htmlFor="res-file">Upload Document to Firebase Storage (PDF / PPT / Doc)</label>
          <input type="file" id="res-file" className="form-control" accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4" />
          <small style={{color: "var(--color-text-muted)", fontSize: "0.74rem"}}>Files are uploaded to Firebase Storage; only download URLs and metadata are stored in Firestore (max 25MB).</small>
        </div>

        <div className="form-group" style={{marginBottom: "0.85rem"}}>
          <label className="form-label" htmlFor="res-url">Or External Document / Video URL (https://...)</label>
          <input type="url" id="res-url" className="form-control" placeholder="https://..." />
        </div>

        <div id="lms-upload-progress-wrap" hidden style={{marginTop: "0.5rem"}}>
          <label htmlFor="lms-upload-progress" style={{fontSize: "0.78rem", fontWeight: "700", display: "block", marginBottom: "4px"}}>Uploading to Firebase Storage...</label>
          <progress id="lms-upload-progress" value="0" max="100" style={{width: "100%", height: "10px"}}></progress>
          <div id="lms-upload-status" role="status" aria-live="polite" style={{fontSize: "0.75rem", color: "#475569", marginTop: "2px"}}></div>
        </div>
      </form></>);

    openReactModal(
      "UPLOAD LEARNING RESOURCE",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Upload',
          className: 'btn-primary',
          onClick: async () => {
            const title = input('res-title').value;
            const subjectId = input('res-subject').value;
            const resourceType = input('res-type').value;
            const description = input('res-desc').value;
            const dueDate = input('res-due-date').value;
            const extUrl = input('res-url').value.trim();
            const fileInput = document.querySelector<HTMLInputElement>('#res-file');
            const selectedFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

            const progWrap = document.getElementById('lms-upload-progress-wrap');
            const progEl = document.querySelector<HTMLProgressElement>('#lms-upload-progress');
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
              if (statusEl) statusEl.textContent = message(err) || 'Upload failed';
              UIService.showToast(message(err), "danger");
            }
          }
        }
      ]
    );
  },

  async openEditModal(resourceId:string) {
    const origin=router.currentView
    const res = await LearningResourceService.getResourceById(resourceId);
    if(this!==workspace || origin!==router.currentView)return
    if (!res) return;

    let subjects = this.subjects || [];
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const modalHtml = (<><form id="edit-resource-form">
        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Resource Title</label>
          <input type="text" id="edit-res-title" className="form-control" defaultValue={this.display(res.title)} required />
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Subject</label>
          <select defaultValue={res.subjectId} id="edit-res-subject" className="form-control">
            {subjects.map(s => (<Fragment key={s.id}><option value={this.display(s.id)} >{this.display(s.name)} ({this.display(s.code)})</option></Fragment>))}
          </select>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Resource Type</label>
          <select defaultValue={res.resourceType} id="edit-res-type" className="form-control">
            <option value="NOTES" >NOTES</option>
            <option value="BOOK" >BOOK</option>
            <option value="ASSIGNMENT" >ASSIGNMENT</option>
            <option value="TUTE" >TUTE</option>
            <option value="VIDEO" >VIDEO LECTURE</option>
            <option value="OTHER" >OTHER</option>
          </select>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Description</label>
          <textarea id="edit-res-desc" className="form-control" rows={3} defaultValue={this.display(res.description || '')} />
        </div>

        {(typeof authService !== 'undefined' && authService.getCurrentUser()?.role === 'ADMIN') ? (<><div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Status</label>
          <select defaultValue={res.status} id="edit-res-status" className="form-control">
            <option value="ACTIVE" >Active</option>
            <option value="INACTIVE" >Inactive</option>
          </select>
        </div></>) : ''}
      </form></>);

    openReactModal(
      "EDIT LEARNING RESOURCE",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: async () => {
            const title = input('edit-res-title').value;
            const subjectId = input('edit-res-subject').value;
            const resourceType = input('edit-res-type').value;
            const description = input('edit-res-desc').value;
            const status = document.getElementById('edit-res-status') ? input('edit-res-status').value : res.status;

            try {
              await LearningResourceService.updateResource(resourceId, { title, subjectId, resourceType, description, status });
              UIService.showToast("Resource updated successfully!", "success");
              UIService.closeModal();
              this.loading = true;
              this.fetchData();
            } catch (err) {
              UIService.showToast(message(err), "danger");
            }
          }
        }
      ]
    );
  },

  deleteResource(id:string) {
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
  async _loadSubjectResourcesIfNeeded(subjectId:string) {
    if (!subjectId || typeof LearningResourceService === 'undefined') return [];
    const cached = LearningResourceService.getCachedSubjectResources
      ? LearningResourceService.getCachedSubjectResources(subjectId)
      : null;
    if (cached) {
      this._subjectResourcesMap[subjectId] = cached;
      return cached;
    }
    this._courseLoading = true;
    refresh();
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
        refresh();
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
        refresh();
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
      refresh();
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
            if (window.FirebaseService && FirebaseService.db) {
              try {
                const snap = await FirebaseService.db.collection('subjects')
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
            if (window.FirebaseService && FirebaseService.db) {
              try {
                const snap = await FirebaseService.db.collection('faculties').where('email', '==', user.email).limit(1).get();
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

      const timeoutPromise = new Promise<never>((_, reject) => {this.timeout=setTimeout(() => reject(new Error('Request timed out')), 10000)});
      await Promise.race([fetchPromise, timeoutPromise]).finally(()=>clearTimeout(this.timeout));

      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      refresh();
    } catch (e) {
      console.error("DigitalLearningView fetchData Error:", e);
      this.error = "Unable to load learning resources. Please try again.";
      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      refresh();
    }
  },

  enter() {
    if (!this.initialized && !this._isFetching && !this.error) {
      this.fetchData();
      return;
    }
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (user && user.role && user.role.toUpperCase() === 'STUDENT' && !this._courseLoading) {
      if (this.lmsSection === 'courses' && this.activeSubjectId && !this._subjectResourcesMap[this.activeSubjectId]) {
        this._ensureSectionResourcesLoaded().then(() => refresh());
      } else if (['materials', 'assignments', 'videos', 'quizzes'].includes(this.lmsSection) && (!this.allResources || this.allResources.length === 0)) {
        // Avoid infinite loop: mark section attempted once per view/semester
        const attemptKey = `${this.lmsSection}:${this.selectedSemester}`;
        if (this._lastSectionAttempt !== attemptKey) {
          this._lastSectionAttempt = attemptKey;
          this._ensureSectionResourcesLoaded().then(() => refresh());
        }
      } else if ((this.activeTab === 'LAB' || this.lmsSection === 'lab') && !this._labLoaded) {
        this._ensureSectionResourcesLoaded().then(() => refresh());
      }
    }
  }

 }
 return model
}
let workspace=createLearning()
export function resetLearning(){
 clearTimeout(workspace.timeout)
 clearTimeout(workspace.searchTimer)
 workspace=createLearning()
}
export const learning = {
 get lmsSection(){return workspace.lmsSection},
 get activeTab(){return workspace.activeTab},
 get subjects(){return workspace.subjects.map(({id,name,code})=>({id,name,code}))},
 get allResources(){return workspace.allResources.map(({id,status,resourceType,title,fileName})=>({id,status,resourceType,title,fileName}))},
 openResourceModal(id:string){return workspace.openResourceModal(id)},
 downloadResource(id:string){return workspace.downloadResource(id)}
}
export function prepareLearning(params:DocumentFields){workspace.configure(params)}
export function DigitalLearningView({screen}:{screen:Screen}){
 const model=workspace
 useLayoutEffect(()=>{
   model.enter()
   return ()=>clearTimeout(model.searchTimer)
 },[model,screen.revision])
 return model.content()
}
