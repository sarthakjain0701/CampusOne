/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM - STUDENT MANAGEMENT (FIRESTORE CONNECTED)
   Bidirectional: Firestore ↔ GUI with real-time listeners.
   ========================================================================== */

const StudentsView = {
  _cachedStudents: [],
  _depts: [],
  _classes: [],
  _lastDoc: null,
  _hasMore: false,
  _isLoading: false,

  render() {
    const departments = departmentService.getDepartments();
    const classes = classService.getClasses();

    return `
      <div class="page-header">
        <h1>Student Management</h1>
        <p>View, enroll, search, edit, and delete student records.</p>
      </div>

      <div class="toolbar" style="display:flex; flex-direction:column; gap:1.25rem; margin-bottom:1.5rem;">
        <!-- HORIZONTAL FILTER BAR -->
        <div class="glass-panel" style="display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; padding:1rem; background:white;">
          <div style="flex:2 1 240px; position:relative; min-width:240px;">
            <i data-lucide="search" style="position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--color-text-muted); width:16px; height:16px;"></i>
            <input type="text" id="student-search" class="form-control" style="width:100%; padding-left:36px;" placeholder="Search name, roll no..." onkeyup="StudentsView.applyFilters()">
          </div>
          <div style="flex:1 1 180px; min-width:160px;">
            <select id="student-dept-filter" class="form-control" style="width:100%;" onchange="StudentsView.onDepartmentChange()">
              <option value="">All Departments</option>
              ${departments.map(d => `<option value="${d.name}">${d.name}</option>`).join('')}
            </select>
          </div>
          <div style="flex:1 1 180px; min-width:160px;">
            <select id="student-section-filter" class="form-control" style="width:100%;" onchange="StudentsView.applyFilters()">
              <option value="">All Sections</option>
            </select>
          </div>
        </div>

        <!-- ACTION BUTTONS -->
        <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
          <button class="btn-primary" onclick="StudentsView.openAddModal()">
            <i data-lucide="user-plus"></i> Enroll Student
          </button>
          <button class="btn-secondary" onclick="BulkImportModal.open('STUDENT')" style="background:#F8FAFC; border-color:#CBD5E1; color:var(--color-navy-dark);">
            <i data-lucide="upload-cloud"></i> Import Students (Excel / CSV)
          </button>
          <button class="btn-secondary" onclick="ExcelImportService.downloadStudentTemplate()" style="background:#F8FAFC; border-color:#CBD5E1; color:var(--color-navy-dark);">
            <i data-lucide="download"></i> Download 7-Cat Template
          </button>
          <button class="btn-secondary" onclick="StudentsView.openPromotionModal()" style="background:#F8FAFC; border-color:#CBD5E1; color:var(--color-navy-dark);">
            <i data-lucide="graduation-cap"></i> Semester Promotion
          </button>
        </div>
      </div>

      <div class="table-container">
        <table class="data-table" id="students-table">
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Student Info</th>
              <th>Department</th>
              <th>Class/Section</th>
              <th>Status</th>
              <th style="width: 50px;"></th>
            </tr>
          </thead>
          <tbody id="students-table-body">
            <tr><td colspan="6" style="text-align:center;"><div class="skeleton" style="height:36px; margin: 10px;"></div></td></tr>
          </tbody>
        </table>
        <div id="student-load-more-container" style="text-align:center; padding:1rem; display:none;">
          <button id="student-load-more-btn" class="btn-secondary" onclick="StudentsView.loadStudents(true)">Load More</button>
        </div>
      </div>

      <!-- VIEW DETAILS DRAWER -->
      <div class="drawer-overlay" id="student-details-drawer" onclick="if(event.target===this) StudentsView.closeDetailsDrawer()">
        <div class="drawer-panel">
          <div class="drawer-header">
            <h3 class="drawer-title">Student Profile</h3>
            <button class="btn-close" onclick="StudentsView.closeDetailsDrawer()"><i data-lucide="x"></i></button>
          </div>
          <div class="drawer-body" id="student-details-content">
          </div>
          <div class="drawer-footer">
            <button class="btn-secondary" onclick="StudentsView.closeDetailsDrawer()">Close</button>
          </div>
        </div>
      </div>
    `;
  },

  afterRender() {
    this.loadStudents(false);
  },

  async loadStudents(isLoadMore = false) {
    if (this._isLoading) return;
    this._isLoading = true;

    const tbody = document.getElementById('students-table-body');
    const loadMoreBtn = document.getElementById('student-load-more-btn');
    const loadMoreContainer = document.getElementById('student-load-more-container');

    if (!isLoadMore) {
      this._lastDoc = null;
      this._cachedStudents = [];
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center;">
              <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.5rem;">
                <i data-lucide="loader" class="spin" style="width:28px; height:28px; color:var(--color-primary);"></i>
                <span style="color:var(--color-text-muted); font-weight:600;">Loading Students...</span>
              </div>
            </td>
          </tr>
        `;
        if (window.lucide) window.lucide.createIcons();
      }
      if (loadMoreContainer) loadMoreContainer.style.display = 'none';
    } else {
      if (loadMoreBtn) loadMoreBtn.innerHTML = `<i data-lucide="loader" class="spin" style="width:16px; height:16px;"></i> Loading...`;
    }

    try {
      const result = await studentService.loadStudents(this._lastDoc, 50);
      this._lastDoc = result.lastDoc;
      this._hasMore = result.hasMore;

      if (!isLoadMore) {
        this._cachedStudents = result.students || [];
      } else {
        this._cachedStudents = [...this._cachedStudents, ...(result.students || [])];
      }

      this._renderTableRows(this._cachedStudents);

      if (loadMoreContainer) {
        loadMoreContainer.style.display = this._hasMore ? 'block' : 'none';
      }
      if (loadMoreBtn) {
        loadMoreBtn.innerHTML = `Load More`;
      }
    } catch (err) {
      if (!isLoadMore && tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center;">
              <div style="display:flex; flex-direction:column; align-items:center; gap:0.75rem;">
                <i data-lucide="alert-circle" style="width:32px; height:32px;"></i>
                <div>
                  <strong>Unable to load student records</strong>
                  <div style="font-size:0.85rem; color:var(--color-text-muted); margin-top:0.25rem;">${err.message || "Please check your network connection."}</div>
                </div>
                <button class="btn-primary" onclick="StudentsView.loadStudents(false)" style="margin-top:0.5rem;">
                  <i data-lucide="refresh-cw"></i> Retry
                </button>
              </div>
            </td>
          </tr>
        `;
        if (window.lucide) window.lucide.createIcons();
      } else {
        UIService.showToast(err.message, "danger");
        if (loadMoreBtn) loadMoreBtn.innerHTML = `Load More`;
      }
    } finally {
      this._isLoading = false;
    }
  },

  _renderTableRows(students) {
    const tbody = document.getElementById('students-table-body');
    if (!tbody) return;

    if (students.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No student records found.</td></tr>';
    } else {
      tbody.innerHTML = students.map(s => `
        <tr>
          <td><strong>${s.rollNumber || s.rollNo || '-'}</strong></td>
          <td>
            <div style="font-weight:600; color:var(--color-navy-dark);">${s.name || 'N/A'}</div>
            <div style="font-size:0.75rem; color:var(--color-text-muted);">${s.email || 'N/A'}</div>
          </td>
          <td>${s.department || 'N/A'}</td>
          <td>Sem ${s.semester || '-'} - Sec ${s.section || '-'}</td>
          <td><span class="status-badge ${s.status === 'ACTIVE' ? 'present' : 'absent'}">${s.status || 'N/A'}</span></td>
          <td>
            <div class="action-menu-container">
              <button class="btn-icon" onclick="StudentsView.toggleActionMenu('${s.id}', event)">
                <i data-lucide="more-vertical"></i>
              </button>
              <div class="action-menu-dropdown" id="action-menu-${s.id}">
                <button class="action-menu-item" onclick="StudentsView.openDetailsDrawer('${s.id}')">
                  <i data-lucide="eye" style="width:16px;"></i> View Details
                </button>
                <button class="action-menu-item" onclick="StudentsView.openEditModal('${s.id}')">
                  <i data-lucide="edit-2" style="width:16px;"></i> Edit Student
                </button>
                <button class="action-menu-item danger" onclick="StudentsView.deleteStudent('${s.id}')">
                  <i data-lucide="trash-2" style="width:16px;"></i> Delete Student
                </button>
              </div>
            </div>
          </td>
        </tr>
      `).join('');
    }
    if (window.lucide) window.lucide.createIcons();
  },

  onDepartmentChange() {
    const dept = document.getElementById('student-dept-filter').value;
    const secSelect = document.getElementById('student-section-filter');
    
    // Clear existing sections
    secSelect.innerHTML = '<option value="">All Sections</option>';
    
    if (dept) {
      // Find classes for this department to populate sections
      let sections = [];
      if (typeof classService !== 'undefined' && classService.getClasses) {
        const classes = classService.getClasses();
        sections = [...new Set(classes.filter(c => c.department === dept).map(c => c.section))].filter(Boolean);
      }
      
      // Fallback: extract from cached students if classes not available
      if (sections.length === 0 && this._cachedStudents.length > 0) {
        sections = [...new Set(this._cachedStudents.filter(s => s.department === dept).map(s => s.section))].filter(Boolean);
      }
      
      sections.sort().forEach(sec => {
        const opt = document.createElement('option');
        opt.value = sec;
        opt.textContent = `Section ${sec}`;
        secSelect.appendChild(opt);
      });
    }
    
    this.applyFilters();
  },

  applyFilters() {
    const searchInput = document.getElementById('student-search');
    const deptInput = document.getElementById('student-dept-filter');
    const secInput = document.getElementById('student-section-filter');
    
    const q = searchInput ? (searchInput.value || '').toLowerCase() : '';
    const dept = deptInput ? deptInput.value : '';
    const sec = secInput ? secInput.value : '';

    let filtered = this._cachedStudents;

    if (dept) {
      filtered = filtered.filter(s => s.department === dept);
    }
    
    if (sec) {
      filtered = filtered.filter(s => s.section === sec);
    }

    if (q) {
      filtered = filtered.filter(s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.rollNumber || s.rollNo || '').toLowerCase().includes(q) ||
        (s.registrationNumber || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q)
      );
    }
    
    this._renderTableRows(filtered);
  },

  openAddModal() {
    const depts = departmentService.getDepartments();

    const html = `      <form id="add-student-form" onsubmit="return false;">
        <div class="form-section">
          <div class="form-section-title">Personal Information</div>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">First Name *</label>
              <input type="text" id="m-stu-firstname" class="form-input" placeholder="e.g. Rahul" required>
            </div>
            <div class="form-group">
              <label class="form-label">Last Name / Full Name *</label>
              <input type="text" id="m-stu-name" class="form-input" placeholder="e.g. Rahul Sharma" required>
            </div>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">Academic Information</div>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Enrollment Year *</label>
              <select id="m-stu-year" class="form-select">
                <option value="2024">2024</option>
                <option value="2025" selected>2025</option>
                <option value="2026">2026</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Department *</label>
              <select id="m-stu-dept" class="form-select">
                <option value="" disabled selected>Select Department ▼</option>
                ${depts.map(d => `<option value="${d.name}">${d.name} (${d.code})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Semester *</label>
              <select id="m-stu-sem" class="form-select">
                <option value="" disabled selected>Select Semester ▼</option>
                ${[1,2,3,4,5,6,7,8].map(s => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Section *</label>
              <select id="m-stu-sec" class="form-select">
                <option value="" disabled selected>Select Section ▼</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Roll Number *</label>
              <input type="text" id="m-stu-roll" class="form-input" placeholder="e.g. 25eptcs006" required>
            </div>
            <div class="form-group">
              <label class="form-label">Registration Number *</label>
              <input type="text" id="m-stu-reg" class="form-input" placeholder="e.g. PIET25CS006" required>
            </div>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">Account Information</div>
          <div class="form-group">
            <label class="form-label">Official Email (Auto-generated)</label>
            <div style="position:relative;">
              <i data-lucide="mail" style="position:absolute; left:1rem; top:50%; transform:translateY(-50%); color:var(--color-primary); width:16px; height:16px;"></i>
              <input type="email" id="m-stu-preview-email" class="form-input" readonly placeholder="Will be generated automatically..." style="padding-left:2.5rem; background-color: var(--color-app-bg); font-family: monospace; color: var(--color-primary); font-weight: 600;">
            </div>
          </div>
        </div>
      </form>
    `;

    UIService.openModal("Add New Student", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Student", className: "btn-primary", onClick: () => this.saveNewStudent() }
    ]);

    const previewFields = ['m-stu-firstname', 'm-stu-year', 'm-stu-dept', 'm-stu-reg'];
    previewFields.forEach(id => {
      const el = document.getElementById(id);
      if(el) {
        el.addEventListener('input', () => {
          const fn = document.getElementById('m-stu-firstname').value;
          const yr = document.getElementById('m-stu-year').value;
          const dp = document.getElementById('m-stu-dept').value;
          const rg = document.getElementById('m-stu-reg').value;
          const preview = studentService.generateOfficialEmail(fn, yr, dp, rg);
          document.getElementById('m-stu-preview-email').value = preview || "Pending...";
        });
      }
    });
    
    setTimeout(() => {
      if(window.lucide) window.lucide.createIcons();
    }, 10);
  },

  async saveNewStudent() {
    const studentData = {
      firstName: document.getElementById('m-stu-firstname').value,
      name: document.getElementById('m-stu-name').value,
      rollNumber: document.getElementById('m-stu-roll').value,
      registrationNumber: document.getElementById('m-stu-reg').value,
      department: document.getElementById('m-stu-dept').value,
      enrollmentYear: document.getElementById('m-stu-year').value,
      semester: document.getElementById('m-stu-sem').value,
      section: document.getElementById('m-stu-sec').value
    };

    try {
      const addedStu = await studentService.addStudent(studentData);
      UIService.closeModal();
      UIService.showToast(
        addedStu.activationEmailSent
          ? `Student provisioned (${addedStu.email}). Password setup link sent.`
          : `Student provisioned (${addedStu.email}). Ask student to use 'Forgot Password' if activation email is delayed.`,
        "success"
      );
      this.loadStudents(false); // Refresh list
    } catch (err) {
      UIService.showToast(err.message, "danger");
    }
  },

  async openEditModal(docId) {
    // Fetch current data from Firestore, NOT from cache
    let stu;
    try {
      stu = await studentService.getStudentById(docId);
    } catch (err) {
      UIService.showToast(err.message, "danger");
      return;
    }
    if (!stu) {
      UIService.showToast("Student not found.", "danger");
      return;
    }

    const html = `
      <form id="edit-student-form">
        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">First Name</label>
            <input type="text" id="m-edit-firstname" class="form-input" value="${stu.firstName || (stu.name || '').split(' ')[0]}">
          </div>
          <div class="form-group">
            <label class="form-label">Full Name</label>
            <input type="text" id="m-edit-name" class="form-input" value="${stu.name || ''}">
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">Registration Number</label>
            <input type="text" id="m-edit-reg" class="form-input" value="${stu.registrationNumber || ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Roll Number (Cannot Edit)</label>
            <input type="text" id="m-edit-roll" class="form-input" value="${stu.rollNumber || stu.rollNo || ''}" disabled>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">Semester</label>
            <select id="m-edit-sem" class="form-select">
              ${[1,2,3,4,5,6,7,8].map(s => `<option value="${s}" ${Number(stu.semester) === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Section</label>
            <select id="m-edit-sec" class="form-select">
              ${['A','B','C'].map(s => `<option value="${s}" ${stu.section === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Status</label>
          <select id="m-edit-status" class="form-select">
            <option value="ACTIVE" ${stu.status === 'ACTIVE' ? 'selected' : ''}>Active</option>
            <option value="INACTIVE" ${stu.status === 'INACTIVE' ? 'selected' : ''}>Inactive</option>
          </select>
        </div>
        <div class="form-grid-2" style="margin-top:0.75rem;">
          <div class="form-group">
            <label class="form-label" style="display:flex; align-items:center; gap:0.5rem;">
              <input type="checkbox" id="m-edit-hold" ${stu.academicHold === true ? 'checked' : ''}>
              Academic Hold (Blocks Semester Promotion)
            </label>
          </div>
          <div class="form-group">
            <label class="form-label">Hold Reason (if held)</label>
            <input type="text" id="m-edit-hold-reason" class="form-input" value="${stu.academicHoldReason || ''}" placeholder="e.g. Pending discipline / fee clearance">
          </div>
        </div>
        <div style="margin-top:0.75rem; padding:0.75rem; background:#FEF3C7; border:1px solid #FDE68A; border-radius:6px;">
          <small style="color:#B45309; display:block; margin-bottom:0.25rem;">Immutable Account Email:</small>
          <strong style="color:#B45309;" id="m-edit-preview-email">${stu.email || ''}</strong>
        </div>
      </form>
    `;

    UIService.openModal("Edit Student Details", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Update Student", className: "btn-primary", onClick: async () => {
        try {
          const fn = document.getElementById('m-edit-firstname').value;
          const reg = document.getElementById('m-edit-reg').value;
          const isHold = document.getElementById('m-edit-hold').checked;
          const holdReason = document.getElementById('m-edit-hold-reason').value.trim();

          await studentService.updateStudent(docId, {
            firstName: fn,
            name: document.getElementById('m-edit-name').value,
            registrationNumber: reg,
            semester: Number(document.getElementById('m-edit-sem').value),
            section: document.getElementById('m-edit-sec').value,
            status: document.getElementById('m-edit-status').value,
            academicHold: isHold,
            academicHoldReason: isHold ? holdReason : ''
          });
          UIService.closeModal();
          UIService.showToast("Student updated successfully.", "success");
          this.loadStudents(false); // Refresh list
        } catch (e) {
          UIService.showToast(e.message, "danger");
        }
      }}
    ]);
  },

  deleteStudent(docId) {
    UIService.showConfirm("Delete Student?", "Are you sure you want to delete this student? This action cannot be undone.", async () => {
      try {
        await studentService.deleteStudent(docId);
        UIService.showToast("Student deleted successfully.", "success");
        this.loadStudents(false); // Refresh list
      } catch (err) {
        UIService.showToast(err.message, "danger");
      }
    });
  },

  toggleActionMenu(id, e) {
    e.stopPropagation();
    document.querySelectorAll('.action-menu-dropdown').forEach(d => d.classList.remove('active'));
    const menu = document.getElementById(`action-menu-${id}`);
    if (menu) menu.classList.toggle('active');
  },

  async openDetailsDrawer(id) {
    document.querySelectorAll('.action-menu-dropdown').forEach(d => d.classList.remove('active'));
    let s = this._cachedStudents.find(x => x.id === id);
    try {
      const full = await studentService.getStudentById(id);
      if (full) s = full;
    } catch (_) {}
    if (!s) return;

    const addlEntries = s.additionalInfo && typeof s.additionalInfo === 'object'
      ? Object.entries(s.additionalInfo)
      : [];

    document.getElementById('student-details-content').innerHTML = `
      <div style="text-align: center; margin-bottom: 1.5rem;">
        <div style="width: 72px; height: 72px; border-radius: 50%; background: var(--color-primary); color: #FFF; font-size: 1.75rem; font-weight: 700; display: flex; align-items: center; justify-content: center; margin: 0 auto 0.75rem auto;">
          ${(s.name || 'U').charAt(0).toUpperCase()}
        </div>
        <h4 style="font-size: 1.2rem; font-weight: 700; color: var(--color-navy-dark); margin: 0;">${s.name || 'N/A'}</h4>
        <div style="font-size: 0.85rem; color: var(--color-text-muted);">${s.email || 'N/A'}</div>
        ${s.academicHold ? `<div style="margin-top:0.5rem;"><span class="status-badge absent">ACADEMIC HOLD${s.academicHoldReason ? ': ' + s.academicHoldReason : ''}</span></div>` : ''}
      </div>

      <div style="margin-bottom: 1.25rem;">
        <h4 style="margin-bottom: 0.75rem; color: var(--color-primary); border-bottom: 1px solid #E2E8F0; padding-bottom: 0.4rem;">Academic &amp; Admission</h4>
        <div class="detail-group"><div class="detail-label">Programme / Branch</div><div class="detail-value">${s.programme || 'B.Tech'} • ${s.branch || s.department || 'N/A'}</div></div>
        <div class="detail-group"><div class="detail-label">Enrollment No</div><div class="detail-value">${s.enrollmentNumber || s.registrationNumber || 'N/A'}</div></div>
        <div class="detail-group"><div class="detail-label">Roll Number</div><div class="detail-value">${s.rollNumber || s.rollNo || 'N/A'}</div></div>
        <div class="detail-group"><div class="detail-label">Registration No</div><div class="detail-value">${s.registrationNumber || s.registrationNo || 'N/A'}</div></div>
        <div class="detail-group"><div class="detail-label">Semester / Section</div><div class="detail-value">Semester ${s.currentSemester || s.semester || '-'} • Section ${s.section || '-'}</div></div>
        <div class="detail-group"><div class="detail-label">Admission No / Date</div><div class="detail-value">${s.admissionNumber || 'N/A'} (${s.admissionDate || '—'})</div></div>
        <div class="detail-group"><div class="detail-label">Academic Year</div><div class="detail-value">${s.academicYear || s.enrollmentYear || 'N/A'}</div></div>
      </div>

      <div style="margin-bottom: 1.25rem;">
        <h4 style="margin-bottom: 0.75rem; color: var(--color-primary); border-bottom: 1px solid #E2E8F0; padding-bottom: 0.4rem;">Personal, Contact, Parent &amp; Address</h4>
        <div class="detail-group"><div class="detail-label">DOB / Gender</div><div class="detail-value">${s.dob || s.dateOfBirth || '—'} • ${s.gender || '—'}</div></div>
        <div class="detail-group"><div class="detail-label">Mobile</div><div class="detail-value">${s.phone || '—'}</div></div>
        <div class="detail-group"><div class="detail-label">Father / Mother</div><div class="detail-value">${s.fatherName || '—'} (${s.fatherPhone || '—'}) / ${s.motherName || '—'}</div></div>
        <div class="detail-group"><div class="detail-label">Permanent Address</div><div class="detail-value">${s.permanentAddress || '—'}</div></div>
        <div class="detail-group"><div class="detail-label">City / State / PIN</div><div class="detail-value">${s.city || '—'}, ${s.state || '—'} - ${s.pinCode || '—'}</div></div>
        ${addlEntries.map(([k, v]) => `<div class="detail-group"><div class="detail-label">${k}</div><div class="detail-value">${v}</div></div>`).join('')}
      </div>

      <div>
        <h4 style="margin-bottom: 0.75rem; color: var(--color-primary); border-bottom: 1px solid #E2E8F0; padding-bottom: 0.4rem;">System Status</h4>
        <div class="detail-group">
          <div class="detail-label">Account Status</div>
          <div class="detail-value"><span class="status-badge ${s.status === 'ACTIVE' ? 'present' : 'absent'}">${s.status || 'N/A'}</span></div>
        </div>
      </div>
    `;

    document.getElementById('student-details-drawer').classList.add('active');
  },
  
  closeDetailsDrawer() {
    document.getElementById('student-details-drawer').classList.remove('active');
  },

  async openPromotionModal() {
    if (typeof SemesterPromotionService === 'undefined') {
      UIService.showToast('SemesterPromotionService is not loaded.', 'danger');
      return;
    }
    const depts = (typeof departmentService !== 'undefined' && departmentService.getDepartments)
      ? departmentService.getDepartments()
      : [];
    const istToday = SemesterPromotionService.getCurrentISTDate();
    const curYear = (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025–26';

    const modalHtml = `
      <div style="font-size:0.88rem; line-height:1.5;">
        <div style="background:#FFFBEB; border:1px solid #FDE68A; color:#92400E; padding:0.75rem 0.9rem; border-radius:8px; margin-bottom:1rem; font-size:0.82rem;">
          <strong>Scheduler Notice (Asia/Kolkata IST):</strong> Unattended background execution requires deploying the external Cloudflare Cron Worker (or Blaze Cloud Scheduler). Manual Dry-Run Cohort Preview &amp; Controlled Promotion run idempotently here without overwriting historical records.
        </div>

        <form id="promo-config-form" onsubmit="return false;">
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Programme</label>
              <select id="promo-prog" class="form-select">
                <option value="B.Tech">B.Tech (8 Semesters)</option>
                <option value="BCA">BCA (6 Semesters)</option>
                <option value="B.Sc">B.Sc (6 Semesters)</option>
                <option value="M.Tech">M.Tech (4 Semesters)</option>
                <option value="MCA">MCA (4 Semesters)</option>
                <option value="MBA">MBA (4 Semesters)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Department</label>
              <select id="promo-dept" class="form-select">
                <option value="ALL">All Departments</option>
                ${depts.map(d => `<option value="${d.name}">${d.name}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Current Semester</label>
              <select id="promo-cur-sem" class="form-select" onchange="document.getElementById('promo-tgt-sem').value = Number(this.value) + 1;">
                ${[1, 2, 3, 4, 5, 6, 7].map(s => `<option value="${s}" ${s === 2 ? 'selected' : ''}>Semester ${s}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Target Semester</label>
              <input type="number" id="promo-tgt-sem" class="form-input" value="3" min="2" max="8">
            </div>
            <div class="form-group">
              <label class="form-label">Target Academic Year</label>
              <input type="text" id="promo-year" class="form-input" value="${curYear}">
            </div>
            <div class="form-group">
              <label class="form-label">Scheduled Date (Asia/Kolkata)</label>
              <input type="date" id="promo-date" class="form-input" value="${istToday}">
            </div>
          </div>

          <div class="form-group" style="margin-top:0.5rem;">
            <label class="form-label">Backlog / Failed Student Policy</label>
            <select id="promo-backlog" class="form-select">
              <option value="HOLD_PENDING_POLICY" selected>Hold Backlog Students (Pending Explicit Policy)</option>
              <option value="PROMOTE_WITH_CARRYOVER">Promote with Carryover Backlogs</option>
            </select>
          </div>
        </form>

        <div id="promo-preview-box" style="margin-top:0.85rem;"></div>
      </div>
    `;

    const readFormConfig = () => ({
      programme: document.getElementById('promo-prog').value,
      department: document.getElementById('promo-dept').value,
      currentSemester: Number(document.getElementById('promo-cur-sem').value),
      targetSemester: Number(document.getElementById('promo-tgt-sem').value),
      academicYear: document.getElementById('promo-year').value.trim(),
      targetAcademicYear: document.getElementById('promo-year').value.trim(),
      scheduledPromotionDate: document.getElementById('promo-date').value,
      backlogPolicy: document.getElementById('promo-backlog').value
    });

    UIService.openModal('Automatic Semester Promotion', modalHtml, [
      { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
      {
        text: 'Preview Cohort (Dry Run)',
        className: 'btn-secondary',
        onClick: async () => {
          const box = document.getElementById('promo-preview-box');
          try {
            const cfg = readFormConfig();
            await SemesterPromotionService.savePromotionConfig(cfg);
            const res = await SemesterPromotionService.previewPromotionCohort(cfg);
            if (box) {
              box.innerHTML = `
                <div style="background:#F8FAFC; border:1px solid #CBD5E1; border-radius:8px; padding:0.75rem;">
                  <div><strong>Job ID:</strong> <code>${res.jobId}</code> | <strong>IST Today:</strong> ${res.istDateNow}</div>
                  <div style="margin-top:0.4rem;">
                    Matched: <strong>${res.matchedTotal}</strong> |
                    Eligible: <strong style="color:#166534;">${res.eligible.length}</strong> |
                    Academic Hold: <strong style="color:#B91C1C;">${res.heldAcademicHold.length}</strong> |
                    Backlog Held: <strong style="color:#92400E;">${res.heldBacklogPolicyRequired.length}</strong> |
                    Already Promoted: <strong>${res.alreadyPromoted.length}</strong>
                  </div>
                </div>
              `;
            }
            UIService.showToast('Promotion configuration saved & cohort previewed.', 'info');
          } catch (err) {
            UIService.showToast(err.message || 'Preview failed.', 'danger');
          }
        }
      },
      {
        text: 'Execute Promotion',
        className: 'btn-primary',
        onClick: async () => {
          try {
            const cfg = readFormConfig();
            const saved = await SemesterPromotionService.savePromotionConfig(cfg);
            const result = await SemesterPromotionService.executeControlledPromotion(saved.id);
            UIService.showToast(`Promotion job ${result.status}: ${result.promotedCount} promoted.`, 'success');
            UIService.closeModal();
            this.loadStudents(false);
          } catch (err) {
            UIService.showToast(err.message || 'Promotion execution failed.', 'danger');
          }
        }
      }
    ]);
  }
};

document.addEventListener('click', (e) => {
  if(!e.target.closest('.action-menu-container')) {
    document.querySelectorAll('.action-menu-dropdown').forEach(d => d.classList.remove('active'));
  }
});

window.StudentsView = StudentsView;

