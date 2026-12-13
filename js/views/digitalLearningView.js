/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - DIGITAL LEARNING VIEW CONTROLLER
   ========================================================================== */

const DigitalLearningView = {
  activeSubjectId: null,
  activeFilterType: 'ALL',
  searchQuery: '',
  loading: true,
  error: null,
  subjects: [],
  allResources: [],
  faculty: [],
  myResources: [],
  assignments: [],
  selectedSemester: 'ALL',
  _isFetching: false,
  initialized: false,
  activeTab: 'FACULTY',
  lmsSection: 'courses',
  labSearchQuery: '',
  labCategoryFilter: 'ALL',

  render(params = {}) {
    const user = authService.getCurrentUser();
    if (!user) return `<div>Please log in.</div>`;

    if (params.lmsSection) {
      this.lmsSection = params.lmsSection;
      params.lmsSection = null;
    }
    if (params.tab) {
      this.activeTab = params.tab;
      params.tab = null;
    }
    if (params.clearSubject) {
      this.activeSubjectId = null;
      params.clearSubject = false;
    }
    if (params.filterType) {
      this.activeFilterType = params.filterType;
      params.filterType = null;
    }

    if (!this.initialized) {
      return `<div style="padding:3rem; text-align:center;">
                <div class="spinner" style="border:4px solid #F1F5F9; border-top:4px solid var(--color-primary); border-radius:50%; width:40px; height:40px; animation:spin 1s linear infinite; margin: 0 auto;"></div>
                <p style="margin-top:1rem; color:var(--color-text-muted);">Loading learning resources...</p>
              </div>`;
    }

    if (this.error) {
      return `<div style="padding:3rem; text-align:center; color:var(--color-danger);">
                <i data-lucide="alert-circle" style="width:48px; height:48px; margin-bottom:1rem; color:var(--color-danger);"></i>
                <p>${this.error}</p>
                <button class="btn-primary" style="margin-top:1rem; margin-left:auto; margin-right:auto;" onclick="DigitalLearningView.fetchData()">Try Again</button>
              </div>`;
    }

    if (params.subjectId) {
      this.activeSubjectId = params.subjectId;
      this.lmsSection = 'courses';
      params.subjectId = null;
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
  // STUDENT VIEW
  // --------------------------------------------------------------------------
  renderStudentView(user) {
    if (!this.students || this.students.length === 0) {
      return `<div style="padding:3rem; text-align:center; color:var(--color-danger);">
                <i data-lucide="alert-circle" style="width:48px; height:48px; margin-bottom:1rem; color:var(--color-danger);"></i>
                <p>Student profile could not be loaded. Please try refreshing.</p>
                <button class="btn-primary" style="margin-top:1rem; margin-left:auto; margin-right:auto;" onclick="DigitalLearningView.fetchData()">Try Again</button>
              </div>`;
    }

    const student = this.students.find(s => s.email === user.email || s.userId === user.uid) || this.students[0];

    // Safely parse semester and department
    const studentSem = Number(student.currentSemester || student.semester) || 1;
    const studentDept = student.department || 'CSE';
    if (this.selectedSemester === 'ALL' && !this._studentSemInitialized) {
      this._studentSemInitialized = true;
      this.selectedSemester = String(studentSem);
    }

    // Filter subjects by selected semester (supports accessing previous semesters read-only!)
    let subjects = (this.subjects || []).filter(s => s.department === studentDept && Number(s.semester) === studentSem);
    if (this.selectedSemester === 'ALL') {
      subjects = (this.subjects || []).filter(s => !s.department || s.department === studentDept);
    } else if (this.selectedSemester) {
      subjects = (this.subjects || []).filter(s => (!s.department || s.department === studentDept) && Number(s.semester) === Number(this.selectedSemester));
    }
    const allResources = (this.allResources || []).filter(r => r.status === 'ACTIVE');

    this.activeTab = this.activeTab || 'FACULTY';
    this.lmsSection = this.lmsSection || (this.activeTab === 'LAB' ? 'lab' : 'courses');
    const facultyTypes = ['NOTES', 'BOOK', 'ASSIGNMENT', 'TUTE', 'OTHER'];
    const facultyResources = allResources.filter(r => facultyTypes.includes(r.resourceType));
    const labResources = allResources.filter(r => !facultyTypes.includes(r.resourceType));

    const semOptions = [];
    for (let s = 1; s <= Math.max(studentSem, 8); s++) {
      semOptions.push(`<option value="${s}" ${String(this.selectedSemester) === String(s) ? 'selected' : ''}>Semester ${s}${s === studentSem ? ' (Current)' : ''}</option>`);
    }
    const isHistoricalLms = this.selectedSemester !== 'ALL' && Number(this.selectedSemester) < studentSem;

    const tabsHtml = `
      <div class="page-header" style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:0.75rem;">
        <div>
          <h1>LEARNING SPACE & DIGITAL RESOURCES</h1>
          <p>Access your courses, study materials, assignments and laboratory resources. ${isHistoricalLms ? '<span class="status-badge active" style="margin-left:6px;">Historical Semester (Read-Only)</span>' : ''}</p>
        </div>
        <select class="form-control" aria-label="Filter learning resources by semester" onchange="DigitalLearningView.selectStudentSemester(this.value)" style="min-width:170px; font-weight:600;">
          ${semOptions.join('')}
          <option value="ALL" ${this.selectedSemester === 'ALL' ? 'selected' : ''}>All Semesters</option>
        </select>
      </div>
      <div class="stu-lms-subtabs" role="group" aria-label="Learning Space sections">
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.activeTab === 'FACULTY' && this.lmsSection === 'courses' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('courses')">
          <i data-lucide="book-open" style="width:16px; height:16px;" aria-hidden="true"></i> My Courses
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.activeTab === 'FACULTY' && this.lmsSection === 'materials' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('materials')">
          <i data-lucide="file-text" style="width:16px; height:16px;" aria-hidden="true"></i> Study Materials
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.activeTab === 'FACULTY' && this.lmsSection === 'assignments' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('assignments')">
          <i data-lucide="clipboard-list" style="width:16px; height:16px;" aria-hidden="true"></i> Assignments
        </button>
        <button type="button" class="stu-lms-subtab" aria-pressed="${this.activeTab === 'LAB' || this.lmsSection === 'lab' ? 'true' : 'false'}" onclick="DigitalLearningView.switchLmsSection('lab')">
          <i data-lucide="flask-conical" style="width:16px; height:16px;" aria-hidden="true"></i> Lab Resources
        </button>
      </div>
    `;

    let tabContentHtml = '';

    if (this.activeTab === 'FACULTY') {
      // If a specific subject is selected, show Subject Resource detail page
      if (this.activeSubjectId && subjects.length > 0) {
        const selectedSubject = subjects.find(s => s.id === this.activeSubjectId) || subjects[0];
        if (selectedSubject) {
            const subjectResources = facultyResources.filter(r => r.subjectId === selectedSubject.id);

            // Group by category
            const categories = [
              { type: 'NOTES', title: 'NOTES', icon: 'file-text' },
              { type: 'BOOK', title: 'BOOK SUGGESTIONS', icon: 'book' },
              { type: 'ASSIGNMENT', title: 'ASSIGNMENTS', icon: 'clipboard-list' },
              { type: 'TUTE', title: 'TUTES', icon: 'help-circle' },
              { type: 'OTHER', title: 'OTHER MATERIALS', icon: 'folder' }
            ];

            tabContentHtml = `
              <div class="page-header" style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 1.5rem;">
                <div>
                  <button class="btn-secondary" onclick="DigitalLearningView.clearSubject()" style="margin-bottom:0.5rem;">
                    <i data-lucide="arrow-left"></i> Back to Subjects
                  </button>
                  <h2 style="margin:0;">${selectedSubject.name} (${selectedSubject.code})</h2>
                  <p style="margin:0.25rem 0 0 0; font-size:0.9rem; color:var(--color-text-muted);">
                    Department: ${selectedSubject.department || 'CSE'} | Credits: ${selectedSubject.credits || 4}
                  </p>
                </div>
                <div>
                  <span class="status-badge active">${subjectResources.length} Resources</span>
                </div>
              </div>

              <!-- SEARCH AND FILTER BAR -->
              <div class="card" style="margin-bottom:1.5rem;">
                <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center;">
                  <div class="search-box" style="flex:1; min-width:240px;">
                    <i data-lucide="search"></i>
                    <input type="text" class="search-input" id="resource-search" placeholder="Search resources..." value="${this.searchQuery}" onkeyup="DigitalLearningView.handleSearch(this.value)">
                  </div>
                  <select class="form-control" style="width:auto; min-width:140px;" onchange="DigitalLearningView.filterCategory(this.value)">
                    <option value="ALL" ${this.activeFilterType === 'ALL' ? 'selected' : ''}>All Types</option>
                    <option value="NOTES" ${this.activeFilterType === 'NOTES' ? 'selected' : ''}>Notes</option>
                    <option value="ASSIGNMENT" ${this.activeFilterType === 'ASSIGNMENT' ? 'selected' : ''}>Assignments</option>
                    <option value="TUTE" ${this.activeFilterType === 'TUTE' ? 'selected' : ''}>Tutes</option>
                    <option value="BOOK" ${this.activeFilterType === 'BOOK' ? 'selected' : ''}>Books</option>
                    <option value="OTHER" ${this.activeFilterType === 'OTHER' ? 'selected' : ''}>Other</option>
                  </select>
                  <button class="btn-secondary" onclick="DigitalLearningView.filterCategory('ALL'); document.getElementById('resource-search').value=''; DigitalLearningView.handleSearch('');">
                    Clear Filters
                  </button>
                </div>
              </div>

              <!-- CATEGORY SECTIONS -->
              <div class="resource-categories-container">
                ${categories.map(cat => {
                  if (this.activeFilterType !== 'ALL' && this.activeFilterType !== cat.type) return '';
                  
                  let catResources = subjectResources.filter(r => r.resourceType === cat.type);
                  if (this.searchQuery) {
                    const q = this.searchQuery.toLowerCase();
                    catResources = catResources.filter(r => r.title.toLowerCase().includes(q) || (r.description && r.description.toLowerCase().includes(q)));
                  }

                  return `
                    <div class="card" style="margin-bottom:1.5rem;">
                      <div class="card-header" style="border-bottom:1px solid #F1F5F9; padding-bottom:0.75rem;">
                        <h3 class="card-title"><i data-lucide="${cat.icon}"></i> ${cat.title} (${catResources.length})</h3>
                      </div>

                      ${catResources.length === 0 ? `
                        <div style="padding:1.5rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem;">
                          No ${cat.title.toLowerCase()} available for this subject.
                        </div>
                      ` : `
                        <div class="resource-list" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap:1rem; margin-top:1rem;">
                          ${catResources.map(r => this.renderResourceCard(r)).join('')}
                        </div>
                      `}
                    </div>
                  `;
                }).join('')}
              </div>
            `;
        }
      } 
      
      if (!tabContentHtml && (this.lmsSection === 'materials' || this.lmsSection === 'assignments')) {
        const isAssign = this.lmsSection === 'assignments';
        const baseList = facultyResources.filter(r => isAssign ? r.resourceType === 'ASSIGNMENT' : r.resourceType !== 'ASSIGNMENT');
        const q = (this.searchQuery || '').trim().toLowerCase();
        const filteredList = q
          ? baseList.filter(r => (r.title && r.title.toLowerCase().includes(q)) || (r.description && r.description.toLowerCase().includes(q)))
          : baseList;

        tabContentHtml = `
          <div class="card" style="margin-bottom:1.5rem;">
            <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center; justify-content:space-between;">
              <div class="search-box" style="flex:1; min-width:240px;">
                <i data-lucide="search"></i>
                <input type="text" class="search-input" placeholder="${isAssign ? 'Search assignments...' : 'Search study materials...'}" value="${this.searchQuery || ''}" onkeyup="DigitalLearningView.handleSearch(this.value)">
              </div>
              ${this.searchQuery ? `<button class="btn-secondary" onclick="DigitalLearningView.handleSearch('')">Clear Search</button>` : ''}
            </div>
          </div>
          ${filteredList.length === 0 ? `
            <div class="stu-state-box">
              <i data-lucide="${isAssign ? 'clipboard-list' : 'folder-open'}" style="width:42px; height:42px; margin-bottom:0.75rem; opacity:0.6;"></i>
              <h2 style="font-size:1.15rem; font-weight:700; color:var(--color-navy-dark); margin:0 0 0.4rem 0;">
                ${isAssign ? 'No assignments published yet.' : 'No study materials published yet.'}
              </h2>
              <p style="margin:0; font-size:0.9rem;">Resources uploaded by your faculty for active courses will appear here.</p>
            </div>
          ` : `
            <div class="stu-materials-grid">
              ${filteredList.map(r => this.renderResourceCard(r, subjects)).join('')}
            </div>
          `}
        `;
      }

      if (!tabContentHtml) {
        // Default Overview Mode: Subject Cards
        if (facultyResources.length === 0 && subjects.length === 0) {
          tabContentHtml = `
            <div style="padding: 4rem; text-align: center; background: white; border: 1px solid var(--color-border); border-radius: 8px;">
              <i data-lucide="folder-open" style="width:48px; height:48px; color:var(--color-text-light); margin-bottom:1rem;"></i>
              <h2 style="font-size:1.25rem; font-weight:700; color:var(--color-navy-dark); margin-bottom:0.5rem;">No faculty learning materials available yet.</h2>
              <p style="color:var(--color-text-muted);">There are currently no subjects or materials assigned to your semester.</p>
            </div>
          `;
        } else {
          tabContentHtml = `
            <!-- SEARCH & FILTER BAR -->
            <div class="card" style="margin-bottom:1.5rem;">
              <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center; justify-content:space-between;">
                <div class="search-box" style="flex:1; min-width:260px;">
                  <i data-lucide="search"></i>
                  <input type="text" class="search-input" placeholder="Search subject or material..." onkeyup="DigitalLearningView.handleGlobalSubjectSearch(this.value)">
                </div>
                <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
                  <select class="form-control" style="width:auto;" onchange="DigitalLearningView.filterSemester(this.value)">
                    <option value="ALL">All Semesters</option>
                    <option value="1">Semester 1</option>
                    <option value="2" selected>Semester 2</option>
                    <option value="3">Semester 3</option>
                    <option value="5">Semester 5</option>
                  </select>
                </div>
              </div>
            </div>

            <!-- SUBJECT CARDS GRID -->
            <div class="subject-cards-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap:1.25rem;">
              ${subjects.map(sub => {
                const subRes = facultyResources.filter(r => r.subjectId === sub.id);
                const notesCount = subRes.filter(r => r.resourceType === 'NOTES').length;
                const assignCount = subRes.filter(r => r.resourceType === 'ASSIGNMENT').length;
                const tuteCount = subRes.filter(r => r.resourceType === 'TUTE').length;
                const bookCount = subRes.filter(r => r.resourceType === 'BOOK').length;

                return `
                  <div class="card" style="display:flex; flex-direction:column; justify-content:space-between; transition:transform 0.2s ease, box-shadow 0.2s ease;">
                    <div>
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.75rem;">
                        <span class="status-badge active" style="font-size:0.75rem;">${sub.code}</span>
                        <span style="font-size:0.8rem; color:var(--color-text-muted);">Sem ${sub.semester}</span>
                      </div>
                      <h3 style="font-size:1.1rem; font-weight:700; color:var(--color-navy-dark); margin-bottom:0.75rem;">${sub.name}</h3>

                      <div class="resource-counts-box" style="background:#F8FAFC; border-radius:8px; padding:0.75rem; display:grid; grid-template-columns: 1fr 1fr; gap:0.5rem; font-size:0.85rem; margin-bottom:1rem;">
                        <div><strong style="color:#2563EB;">${notesCount}</strong> Notes</div>
                        <div><strong style="color:#D97706;">${assignCount}</strong> Assignments</div>
                        <div><strong style="color:#7C3AED;">${tuteCount}</strong> Tutes</div>
                        <div><strong style="color:#3B82F6;">${bookCount}</strong> Books</div>
                      </div>
                    </div>

                    <button class="btn-primary" style="width:100%; justify-content:center;" onclick="DigitalLearningView.openSubject('${sub.id}')">
                      <i data-lucide="book-open"></i> Open Subject
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
      }
    } else if (this.activeTab === 'LAB') {
      if (labResources.length === 0) {
        tabContentHtml = `
          <div style="padding: 4rem; text-align: center; background: white; border: 1px solid var(--color-border); border-radius: 8px;">
            <i data-lucide="flask-conical" style="width:48px; height:48px; color:var(--color-text-light); margin-bottom:1rem;"></i>
            <h2 style="font-size:1.25rem; font-weight:700; color:var(--color-navy-dark); margin-bottom:0.5rem;">No lab learning materials available yet.</h2>
            <p style="color:var(--color-text-muted);">There are currently no laboratory materials uploaded for your department and semester.</p>
          </div>
        `;
      } else {
        // LAB RESOURCES VIEW
        let filteredLab = labResources;
        if (this.labCategoryFilter && this.labCategoryFilter !== 'ALL') {
           filteredLab = filteredLab.filter(r => r.resourceType === this.labCategoryFilter);
        }
        if (this.labSearchQuery) {
           const q = this.labSearchQuery.toLowerCase();
           filteredLab = filteredLab.filter(r => (r.title && r.title.toLowerCase().includes(q)) || (r.laboratoryName && r.laboratoryName.toLowerCase().includes(q)));
        }

        const labCategories = [
          { value: 'LAB MANUAL', label: 'Lab Manual' },
          { value: 'PRACTICAL GUIDE', label: 'Practical Guide' },
          { value: 'EXPERIMENT PROCEDURE', label: 'Experiment Procedure' },
          { value: 'EQUIPMENT MANUAL', label: 'Equipment Manual' },
          { value: 'EQUIPMENT USAGE GUIDE', label: 'Equipment Usage Guide' },
          { value: 'PROGRAMMING LAB MATERIAL', label: 'Programming Lab Material' },
          { value: 'LAB SYLLABUS', label: 'Lab Syllabus' },
          { value: 'LAB INSTRUCTIONS', label: 'Lab Instructions' },
          { value: 'SAFETY GUIDELINES', label: 'Safety Guidelines' },
          { value: 'REFERENCE MATERIAL', label: 'Reference Material' },
          { value: 'LAB VIDEO / TUTORIAL', label: 'Lab Video / Tutorial' },
          { value: 'LAB NOTICE', label: 'Lab Notice' },
          { value: 'IMPORTANT LAB DOCUMENT', label: 'Important Lab Document' },
          { value: 'USEFUL LAB RESOURCE', label: 'Useful Lab Resource' },
          { value: 'OTHER LAB MATERIAL', label: 'Other Lab Material' }
        ];

        tabContentHtml = `
          <div class="card" style="margin-bottom:1.5rem;">
            <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center;">
              <div class="search-box" style="flex:1; min-width:240px;">
                <i data-lucide="search"></i>
                <input type="text" class="search-input" placeholder="Search lab materials or room..." value="${this.labSearchQuery}" onkeyup="DigitalLearningView.handleLabSearch(this.value)">
              </div>
              <select class="form-control" style="width:auto; min-width:200px;" onchange="DigitalLearningView.filterLabCategory(this.value)">
                <option value="ALL">All Lab Categories</option>
                ${labCategories.map(c => `<option value="${c.value}" ${this.labCategoryFilter === c.value ? 'selected' : ''}>${c.label}</option>`).join('')}
              </select>
            </div>
          </div>
          
          <div class="resource-list" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap:1rem;">
            ${filteredLab.map(r => this.renderLabResourceCard(r)).join('')}
          </div>
        `;
      }
    }

    return tabsHtml + tabContentHtml;
  },

  renderLabResourceCard(resource) {
    const labInfo = resource.laboratoryName ? `<div style="font-size:0.75rem; color:var(--color-text-muted); margin-bottom:0.25rem;"><i data-lucide="map-pin" style="width:12px; height:12px;"></i> ${resource.laboratoryName}</div>` : '';
    return `
      <div class="resource-card" style="border:1px solid #E2E8F0; border-radius:10px; padding:1rem; background:#FFFFFF; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.5rem;">
            <span class="status-badge active" style="font-size:0.7rem; text-transform:uppercase;">${resource.resourceType}</span>
            <span style="font-size:0.75rem; color:var(--color-text-muted);">${resource.uploadedAt}</span>
          </div>
          ${labInfo}
          <h4 style="font-size:0.95rem; font-weight:600; color:var(--color-navy-dark); margin-bottom:0.4rem;">${resource.title}</h4>
          <p style="font-size:0.825rem; color:var(--color-text-muted); line-height:1.4; margin-bottom:0.75rem;">${resource.description || 'No description provided.'}</p>
        </div>

        <div style="border-top:1px solid #F1F5F9; padding-top:0.5rem; display:flex; gap:0.5rem;">
          <button class="btn-secondary" style="flex:1; justify-content:center;" onclick="DigitalLearningView.openResourceModal('${resource.id}')">
            <i data-lucide="eye"></i> Open
          </button>
          <button class="btn-primary" style="flex:1; justify-content:center;" onclick="DigitalLearningView.downloadResource('${resource.id}')">
            <i data-lucide="download"></i> Download
          </button>
        </div>
      </div>
    `;
  },

  renderResourceCard(resource, subjectList = null) {
    const subs = subjectList || this.subjects || [];
    const sub = subs.find(s => s.id === resource.subjectId);
    const fileStr = String(resource.fileName || '').toLowerCase();
    let fileTypeLabel = resource.resourceType || 'FILE';
    let fileIcon = 'file-text';
    if (fileStr.endsWith('.ppt') || fileStr.endsWith('.pptx')) fileIcon = 'presentation';
    else if (fileStr.endsWith('.mp4') || fileStr.endsWith('.webm')) fileIcon = 'play-circle';
    else if (String(resource.fileUrl || resource.url || '').startsWith('http')) fileIcon = 'external-link';

    return `
      <div class="resource-card stu-material-card" style="border:1px solid #E2E8F0; border-radius:14px; padding:1rem; background:#FFFFFF; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:0.5rem;">
            <span class="stu-file-badge" style="font-size:0.7rem; text-transform:uppercase;">
              <i data-lucide="${fileIcon}" style="width:12px; height:12px;"></i> ${fileTypeLabel}
            </span>
            <span style="font-size:0.75rem; color:var(--color-text-muted);">${resource.uploadedAt || ''}</span>
          </div>
          ${sub ? `<div style="font-size:0.76rem; color:#0F766E; font-weight:700; margin-bottom:0.25rem;">${sub.name} (${sub.code || ''})</div>` : ''}
          <h4 style="font-size:0.96rem; font-weight:700; color:var(--color-navy-dark); margin:0 0 0.4rem 0;">${resource.title || 'Learning Resource'}</h4>
          <p style="font-size:0.825rem; color:var(--color-text-muted); line-height:1.4; margin:0 0 0.75rem 0;">${resource.description || 'No description provided.'}</p>
        </div>

        <div style="border-top:1px solid #F1F5F9; padding-top:0.6rem; display:flex; gap:0.5rem;">
          <button class="btn-secondary" style="flex:1; justify-content:center;" onclick="DigitalLearningView.openResourceModal('${resource.id}')">
            <i data-lucide="eye"></i> Open
          </button>
          <button class="btn-primary" style="flex:1; justify-content:center;" onclick="DigitalLearningView.downloadResource('${resource.id}')">
            <i data-lucide="download"></i> Download
          </button>
        </div>
      </div>
    `;
  },

  // --------------------------------------------------------------------------
  // FACULTY VIEW
  // --------------------------------------------------------------------------
  renderFacultyView(user) {
    const faculty = this.faculty.find(f => f.email === user.email || f.userId === user.uid) || { id: user.uid || user.id, name: user.name || user.displayName || 'Faculty', email: user.email };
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
        <button class="btn-primary" onclick="DigitalLearningView.openUploadModal()">
          <i data-lucide="upload-cloud"></i> Upload Resource
        </button>
      </div>

      <!-- MY SUBJECTS SUMMARY CARDS -->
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
                  <h4 style="font-size:0.95rem; font-weight:700; margin:0;">${sub ? sub.name : asgn.subjectId}</h4>
                  <span style="font-size:0.8rem; color:var(--color-text-muted);">${sub ? sub.code : ''} | ${count} Resources</span>
                </div>
                <button class="btn-secondary"  onclick="DigitalLearningView.openUploadModal('${asgn.subjectId}')">
                  + Upload
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- FACULTY RESOURCE MANAGEMENT TABLE -->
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
                      <td><strong>${r.title}</strong></td>
                      <td>${sub ? sub.name : r.subjectId}</td>
                      <td><span class="status-badge ${r.resourceType.toLowerCase()}">${r.resourceType}</span></td>
                      <td><code>${r.fileName}</code></td>
                      <td>${r.uploadedAt}</td>
                      <td><span class="status-badge ${r.status.toLowerCase()}">${r.status}</span></td>
                      <td>
                        <button class="btn-icon" title="Edit" onclick="DigitalLearningView.openEditModal('${r.id}')"><i data-lucide="edit-2"></i></button>
                        <button class="btn-icon" style="color:var(--color-danger);" title="Delete" onclick="DigitalLearningView.deleteResource('${r.id}')"><i data-lucide="trash-2"></i></button>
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

  // --------------------------------------------------------------------------
  // ADMIN VIEW
  // --------------------------------------------------------------------------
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
        <button class="btn-primary" onclick="DigitalLearningView.openUploadModal()">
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
                    <td><strong>${r.title}</strong></td>
                    <td>${sub ? sub.name : r.subjectId} <br><small style="color:var(--color-text-muted)">${r.laboratoryName ? 'Lab: ' + r.laboratoryName : ''}</small></td>
                    <td><span class="status-badge active">${r.resourceType}</span></td>
                    <td><code>${r.fileName}</code></td>
                    <td>
                      <small>${r.uploadedBy || r.facultyId || 'Admin'}</small><br>
                      <small style="color:var(--color-text-muted)">${r.uploadedAt || ''}</small>
                    </td>
                    <td><span class="status-badge ${r.status.toLowerCase()}">${r.status}</span></td>
                    <td>
                      <button class="btn-icon" title="Edit" onclick="DigitalLearningView.openEditModal('${r.id}')"><i data-lucide="edit-2"></i></button>
                      <button class="btn-icon" style="color:var(--color-danger);" title="Delete" onclick="DigitalLearningView.deleteResource('${r.id}')"><i data-lucide="trash-2"></i></button>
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

  switchTab(tabId) {
    this.activeTab = tabId;
    this.lmsSection = tabId === 'LAB' ? 'lab' : 'courses';
    App.renderCurrentView();
  },

  switchLmsSection(section) {
    this.lmsSection = section;
    this.activeTab = section === 'lab' ? 'LAB' : 'FACULTY';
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
    App.renderCurrentView();
  },

  handleLabSearch(val) {
    this.labSearchQuery = val;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => App.renderCurrentView(), 300);
  },

  filterLabCategory(val) {
    this.labCategoryFilter = val;
    App.renderCurrentView();
  },

  filterSemester(val) {
    this.selectedSemester = val;
    this.loading = true; this.fetchData();
  },

  handleGlobalSubjectSearch(val) {
    this.searchQuery = val;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => App.renderCurrentView(), 300);
  },

  openSubject(subjectId) {
    this.activeSubjectId = subjectId;
    App.renderCurrentView();
  },

  clearSubject() {
    this.activeSubjectId = null;
    App.renderCurrentView();
  },

  filterCategory(type) {
    this.activeFilterType = type;
    App.renderCurrentView();
  },

  handleSearch(val) {
    this.searchQuery = val;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => App.renderCurrentView(), 300);
  },

  async openResourceModal(resourceId) {
    const res = await LearningResourceService.getResourceById(resourceId);
    if (!res) return;

    UIService.openModal(
      res.title,
      `
        <div style="line-height:1.6;">
          <p><strong>Resource Type:</strong> ${res.resourceType}</p>
          <p><strong>File Name:</strong> <code>${res.fileName}</code></p>
          <p><strong>Description:</strong></p>
          <div style="background:#F8FAFC; padding:0.75rem; border-radius:6px; font-size:0.9rem;">
            ${res.description || 'No additional details provided.'}
          </div>
          <p style="margin-top:1rem; font-size:0.8rem; color:var(--color-text-muted);">Uploaded on: ${res.uploadedAt}</p>
        </div>
      `,
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Download Mock File', className: 'btn-primary', onClick: async () => { UIService.closeModal(); this.downloadResource(resourceId); } }
      ]
    );
  },

  async downloadResource(resourceId) {
    const res = await LearningResourceService.getResourceById(resourceId);
    UIService.showToast(`Downloading mock file: ${res ? res.fileName : 'Material.pdf'}...`, 'success');
  },

  openUploadModal(presetSubjectId = '') {
    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const modalHtml = `
      <form id="upload-resource-form">
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Title <span style="color:red;">*</span></label>
          <input type="text" id="res-title" class="form-control" placeholder="e.g. Unit 1 Notes" required>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Subject <span style="color:red;">*</span></label>
          <select id="res-subject" class="form-control" required>
            ${subjects.map(s => `
              <option value="${s.id}" ${s.id === presetSubjectId ? 'selected' : ''}>${s.name} (${s.code})</option>
            `).join('')}
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Type <span style="color:red;">*</span></label>
          <select id="res-type" class="form-control" required>
            <option value="NOTES">NOTES</option>
            <option value="BOOK">BOOK SUGGESTION</option>
            <option value="ASSIGNMENT">ASSIGNMENT</option>
            <option value="TUTE">TUTE</option>
            <option value="OTHER">OTHER</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Description</label>
          <textarea id="res-desc" class="form-control" rows="3" placeholder="Brief summary of topic covered..."></textarea>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Upload File (PDF / Doc) <span style="color:red;">*</span></label>
          <input type="file" id="res-file" class="form-control" accept=".pdf,.doc,.docx,.ppt,.pptx">
          <small style="color:var(--color-text-muted); font-size:0.75rem;">Max size: 25MB (Mock Upload handled)</small>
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
            const fileInput = document.getElementById('res-file');
            
            const fileName = fileInput.files && fileInput.files[0] ? fileInput.files[0].name : `${title.replace(/\s+/g, '_')}.pdf`;

            try {
              await LearningResourceService.createResource({
                title, subjectId, resourceType, description, fileName
              });
              UIService.showToast("Learning resource uploaded successfully!", "success");
              UIService.closeModal();
              this.loading = true; this.fetchData();
            } catch (err) {
              UIService.showToast(err.message, "danger");
            }
          } 
        }
      ]
    );
  },

  openEditModal(resourceId) {
    const res = LearningResourceService.getResourceById(resourceId);
    if (!res) return;

    let subjects = this.subjects;
    if (this.selectedSemester !== 'ALL') {
      subjects = subjects.filter(s => s.semester === Number(this.selectedSemester));
    }
    const modalHtml = `
      <form id="edit-resource-form">
        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Title</label>
          <input type="text" id="edit-res-title" class="form-control" value="${res.title}" required>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Subject</label>
          <select id="edit-res-subject" class="form-control">
            ${subjects.map(s => `
              <option value="${s.id}" ${s.id === res.subjectId ? 'selected' : ''}>${s.name} (${s.code})</option>
            `).join('')}
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Resource Type</label>
          <select id="edit-res-type" class="form-control">
            <option value="NOTES" ${res.resourceType === 'NOTES' ? 'selected' : ''}>NOTES</option>
            <option value="BOOK" ${res.resourceType === 'BOOK' ? 'selected' : ''}>BOOK SUGGESTION</option>
            <option value="ASSIGNMENT" ${res.resourceType === 'ASSIGNMENT' ? 'selected' : ''}>ASSIGNMENT</option>
            <option value="TUTE" ${res.resourceType === 'TUTE' ? 'selected' : ''}>TUTE</option>
            <option value="OTHER" ${res.resourceType === 'OTHER' ? 'selected' : ''}>OTHER</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom:1rem;">
          <label class="form-label">Description</label>
          <textarea id="edit-res-desc" class="form-control" rows="3">${res.description || ''}</textarea>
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
              this.loading = true; this.fetchData();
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
      this.loading = true; this.fetchData();
    });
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
          // 1. Safe Auth State: Use existing user profile rather than querying all students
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
          
          // 2. Optimized Subjects: Fetch subjects for this department/semester safely
          this.subjects = [];
          if (typeof subjectService !== 'undefined') {
             const allSubjs = (subjectService.getSubjects && typeof subjectService.getSubjects === 'function') ? subjectService.getSubjects() : [];
             if (window.FirebaseService && window.FirebaseService.db) {
               try {
                 const snap = await window.FirebaseService.db.collection('subjects')
                    .where('department', '==', student.department)
                    .get();
                 this.subjects = snap.docs.map(d => ({id: d.id, ...d.data()}));
               } catch (err) {
                 this.subjects = allSubjs.filter(s => s.department === student.department);
               }
             }
             if (!this.subjects || this.subjects.length === 0) {
               this.subjects = allSubjs.filter(s => s.department === student.department);
             }
          }
          
          // 3. Optimized Learning Resources: Fetch resources for ALL subjects relevant to the student
          this.allResources = [];
          if (window.FirebaseService && window.FirebaseService.db) {
              let facultyRes = [];
              
              if (this.subjects && this.subjects.length > 0) {
                const subjectIds = this.subjects.map(s => s.id);
                // Chunk queries into groups of 10 to satisfy Firestore 'in' limits
                for (let i = 0; i < subjectIds.length; i += 10) {
                  const chunk = subjectIds.slice(i, i + 10);
                  try {
                    const snap = await window.FirebaseService.db.collection('learningResources')
                        .where('subjectId', 'in', chunk)
                        .where('status', '==', 'ACTIVE')
                        .get();
                    facultyRes.push(...snap.docs.map(d => ({id: d.id, ...d.data()})));
                  } catch(e) {
                    console.error("Error fetching chunk of learning resources", e);
                  }
                }
              }
              
              const allMap = new Map();
              facultyRes.forEach(r => allMap.set(r.id, r));
              this.allResources = Array.from(allMap.values());
          } else {
              const allRes = await LearningResourceService.getAllResources();
              const subIds = this.subjects.map(s => s.id);
              this.allResources = allRes.filter(r => subIds.includes(r.subjectId) && r.status === 'ACTIVE');
          }

        } else if (user && AuthorizationService.isAcademicStaff(user)) {
           // Faculty logic
           if (typeof facultyService !== 'undefined') {
             if (window.FirebaseService && window.FirebaseService.db) {
                try {
                  const snap = await window.FirebaseService.db.collection('faculties').where('email', '==', user.email).limit(1).get();
                  this.faculty = snap.docs.map(d => ({id: d.id, ...d.data()}));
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
           // Admin logic
           if (typeof subjectService !== 'undefined') {
              this.subjects = subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : (subjectService.getSubjects ? subjectService.getSubjects() : []);
           }
           this.allResources = await LearningResourceService.getAllResources();
        }
      })();

      // 4. Timeout Protection: Stop waiting after 10 seconds to prevent permanent freezing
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

  selectStudentSemester(sem) {
    this._studentSemInitialized = true;
    this.selectedSemester = sem || 'ALL';
    this.activeSubjectId = null;
    App.renderCurrentView();
  },

  afterRender() {
    if (!this.initialized && !this._isFetching && !this.error) {
       this.fetchData();
    }
  }
};

window.DigitalLearningView = DigitalLearningView;

