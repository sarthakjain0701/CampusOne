/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM - PROFILE VIEW
   Reads live authenticated role profile from Firestore (no mock fallback).
   ========================================================================== */

const ProfileView = {
  loading: true,
  error: null,
  _isFetching: false,
  _loadedForKey: null,
  myStudent: null,
  myFaculty: null,

  resetSessionState() {
    this.loading = true;
    this.error = null;
    this._isFetching = false;
    this._loadedForKey = null;
    this.myStudent = null;
    this.myFaculty = null;
  },

  afterRender() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    const userKey = `${user.role}:${(user.email || user.uid || '').toLowerCase().trim()}`;
    if (this._loadedForKey !== userKey || this.loading) {
      this.fetchData();
    } else if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  retry() {
    this.loading = true;
    this.error = null;
    this._loadedForKey = null;
    this.fetchData();
  },

  copyEmail(email) {
    if (!email || !navigator.clipboard) return;
    navigator.clipboard.writeText(email).then(() => {
      if (window.UIService && window.UIService.showToast) {
        UIService.showToast('Email copied', 'success');
      }
    }).catch(() => {});
  },

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  async fetchData() {
    if (this._isFetching) return;
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) {
      this.loading = false;
      App.renderCurrentView();
      return;
    }

    const userKey = `${user.role}:${(user.email || user.uid || '').toLowerCase().trim()}`;
    this._isFetching = true;
    this.loading = true;
    this.error = null;
    App.renderCurrentView();

    try {
      const fetchPromise = (async () => {
        const userEmail = (user.email || '').toLowerCase().trim();

        if (user.role === 'STUDENT') {
          let resolved = null;
          if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
            resolved = await studentService.resolveStudentProfile(user);
          }
          if (!resolved && typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
            const list = await studentService.getStudentsFromFirestore();
            resolved = (list || []).find(s =>
              (s.email && s.email.toLowerCase().trim() === userEmail) ||
              (user.uid && (s.uid === user.uid || s.userId === user.uid))
            ) || null;
          }
          this.myStudent = resolved;
          this.myFaculty = null;

          // Keep Student Portal shell header synced on direct #/profile refresh
          if (resolved && window.DashboardStudent && !window.DashboardStudent.myStudent) {
            window.DashboardStudent.myStudent = resolved;
            window.DashboardStudent.profileMissing = false;
          }
        } else if (user.role === 'FACULTY' || user.role === 'LAB_ASSISTANT') {
          let matchedFaculty = null;
          if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
            const facultyList = await facultyService.getFacultyFromFirestore();
            matchedFaculty = (facultyList || []).find(f =>
              (f.email && f.email.toLowerCase().trim() === userEmail) ||
              (user.uid && (f.uid === user.uid || f.userId === user.uid))
            ) || null;
          }
          this.myFaculty = matchedFaculty;
          this.myStudent = null;
        } else {
          this.myStudent = null;
          this.myFaculty = null;
        }
      })();

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out')), 10000)
      );
      await Promise.race([fetchPromise, timeoutPromise]);

      this._loadedForKey = userKey;
      this.loading = false;
      this._isFetching = false;
      App.renderCurrentView();
    } catch (e) {
      console.error('ProfileView fetchData error:', e);
      this.error = 'Unable to load profile details from Firestore.';
      this.loading = false;
      this._isFetching = false;
      App.renderCurrentView();
    }
  },

  render() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) {
      return `<div class="card" style="padding:2rem; text-align:center;">Please log in to view your profile.</div>`;
    }

    const styles = `
      <style>
        .profile-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.5rem;
        }
        .profile-layout > * {
          min-width: 0;
        }
        @media (min-width: 768px) {
          .profile-layout {
            grid-template-columns: 300px minmax(0, 1fr);
          }
        }
        @media (min-width: 900px) {
          .profile-layout {
            grid-template-columns: 336px minmax(0, 1fr);
          }
        }
        .profile-email-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          max-width: 100%;
          height: 34px;
          padding: 0 0.75rem;
          margin: 0;
          border-radius: 999px;
          background: #F8FAFC;
          border: 1px solid var(--color-border, #E2E8F0);
          color: var(--color-text-muted, #64748B);
          font-size: 0.78rem;
          font-weight: 500;
          white-space: nowrap;
          box-sizing: border-box;
        }
        .profile-email-text {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .profile-details-card {
          padding: 1.25rem;
          box-sizing: border-box;
        }
        @media (min-width: 640px) {
          .profile-details-card {
            padding: 1.75rem 2rem;
          }
        }
        .profile-info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1.5rem;
          margin-top: 1rem;
        }
        .info-group label {
          display: block;
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--color-text-muted, #64748B);
          text-transform: uppercase;
          margin-bottom: 0.25rem;
          letter-spacing: 0.05em;
        }
        .info-group p {
          margin: 0;
          font-size: 1rem;
          font-weight: 600;
          color: var(--color-navy-dark, #0F172A);
          word-break: break-word;
        }
        .info-group code {
          background: #F1F5F9;
          padding: 0.2rem 0.5rem;
          border-radius: 6px;
          color: var(--color-primary, #1D4ED8);
          font-weight: 700;
        }
      </style>
    `;

    if (this.loading) {
      return `
        ${styles}
        <div class="page-header">
          <h1>User Profile</h1>
          <p>Personal details, role credentials, and contact information.</p>
        </div>
        <div class="card" style="padding: 3rem; text-align: center;">
          <div style="display:inline-block; width:36px; height:36px; border:3px solid #E2E8F0; border-top-color:var(--color-primary, #1D4ED8); border-radius:50%; animation:spin 1s infinite linear;"></div>
          <p style="margin-top:1rem; color:var(--color-text-muted, #64748B);">Loading your profile...</p>
        </div>
      `;
    }

    const displayName = (user.role === 'STUDENT' && this.myStudent && this.myStudent.name)
      || (this.myFaculty && this.myFaculty.name)
      || user.name
      || 'User';
    const displayEmail = user.email || '';
    const contactPhone = (user.role === 'STUDENT' && this.myStudent
      ? (this.myStudent.phone || this.myStudent.mobile || this.myStudent.contactNumber)
      : (this.myFaculty && this.myFaculty.phone))
      || user.phone
      || 'Not Provided';

    let roleDetails = '';
    if (user.role === 'STUDENT') {
      const s = this.myStudent;
      if (this.error) {
        roleDetails = `
          <div class="info-group" style="grid-column: 1 / -1;">
            <label>Profile Status</label>
            <p style="color:#DC2626;">${this._escapeHtml(this.error)}</p>
            <button type="button" class="btn-secondary btn-sm" style="margin-top:0.75rem;" onclick="ProfileView.retry()">Retry</button>
          </div>
        `;
      } else if (s) {
        const regNo = s.registrationNumber || s.registrationNo || s.regNo || 'Not Available';
        const rollNo = s.rollNumber || s.rollNo || 'Not Available';
        const dept = s.department || 'Not Available';
        const sem = s.semester ? `Semester ${s.semester}` : 'Not Available';
        const sec = s.section ? `Section ${s.section}` : 'Not Available';
        const batchOrYear = s.enrollmentYear || s.batch || 'Not Available';

        roleDetails = `
          <div class="info-group">
            <label>Roll Number</label>
            <p>${this._escapeHtml(rollNo)}</p>
          </div>
          <div class="info-group">
            <label>Registration Number</label>
            <p><code>${this._escapeHtml(regNo)}</code></p>
          </div>
          <div class="info-group">
            <label>Enrollment Number</label>
            <p>${this._escapeHtml(s.enrollmentNumber || regNo)}</p>
          </div>
          <div class="info-group">
            <label>Programme &amp; Branch</label>
            <p>${this._escapeHtml(s.programme || 'B.Tech')} — ${this._escapeHtml(s.branch || dept)}</p>
          </div>
          <div class="info-group">
            <label>Department</label>
            <p>${this._escapeHtml(dept)}</p>
          </div>
          <div class="info-group">
            <label>Semester</label>
            <p>${this._escapeHtml(sem)}</p>
          </div>
          <div class="info-group">
            <label>Section</label>
            <p>${this._escapeHtml(sec)}</p>
          </div>
          <div class="info-group">
            <label>Academic Year / Batch</label>
            <p>${this._escapeHtml(s.academicYear || batchOrYear)}</p>
          </div>
          ${s.dob || s.dateOfBirth ? `<div class="info-group"><label>Date of Birth</label><p>${this._escapeHtml(s.dob || s.dateOfBirth)}</p></div>` : ''}
          ${s.gender ? `<div class="info-group"><label>Gender</label><p>${this._escapeHtml(s.gender)}</p></div>` : ''}
          ${s.fatherName ? `<div class="info-group"><label>Father's Name</label><p>${this._escapeHtml(s.fatherName)}${s.fatherPhone ? ` (${this._escapeHtml(s.fatherPhone)})` : ''}</p></div>` : ''}
          ${s.motherName ? `<div class="info-group"><label>Mother's Name</label><p>${this._escapeHtml(s.motherName)}${s.motherPhone ? ` (${this._escapeHtml(s.motherPhone)})` : ''}</p></div>` : ''}
          ${s.permanentAddress ? `<div class="info-group"><label>Permanent Address</label><p>${this._escapeHtml(s.permanentAddress)}</p></div>` : ''}
          ${s.city || s.state || s.pinCode ? `<div class="info-group"><label>City / State / PIN</label><p>${this._escapeHtml([s.city, s.state, s.pinCode].filter(Boolean).join(', '))}</p></div>` : ''}
          ${s.admissionNumber ? `<div class="info-group"><label>Admission No / Date</label><p>${this._escapeHtml(s.admissionNumber)}${s.admissionDate ? ` (${this._escapeHtml(s.admissionDate)})` : ''}</p></div>` : ''}
        `;
      } else {
        roleDetails = `
          <div class="info-group" style="grid-column: 1 / -1;">
            <label>Student Record</label>
            <p style="color:var(--color-text-muted, #64748B);">Student profile record is unavailable for this account.</p>
          </div>
        `;
      }
    } else if (user.role === 'FACULTY' || user.role === 'LAB_ASSISTANT') {
      const f = this.myFaculty;
      const roleLabel = user.role === 'LAB_ASSISTANT' ? 'Lab Assistant' : 'Faculty';
      if (f) {
        roleDetails = `
          <div class="info-group">
            <label>Staff Type</label>
            <p>${this._escapeHtml(roleLabel)}</p>
          </div>
          <div class="info-group">
            <label>Employee ID</label>
            <p>${this._escapeHtml(f.employeeId || 'Not Available')}</p>
          </div>
          <div class="info-group">
            <label>Department</label>
            <p>${this._escapeHtml(f.department || 'Not Available')}</p>
          </div>
          <div class="info-group">
            <label>Designation</label>
            <p>${this._escapeHtml(f.designation || roleLabel)}</p>
          </div>
        `;
      } else {
        roleDetails = `
          <div class="info-group">
            <label>Staff Type</label>
            <p>${this._escapeHtml(roleLabel)}</p>
          </div>
        `;
      }
    } else if (user.role === 'LIBRARIAN') {
      roleDetails = `
        <div class="info-group">
          <label>Staff Type</label>
          <p>Librarian</p>
        </div>
        <div class="info-group">
          <label>Access Level</label>
          <p>Library Management</p>
        </div>
      `;
    } else {
      roleDetails = `
        <div class="info-group">
          <label>Admin Level</label>
          <p>System Administrator</p>
        </div>
      `;
    }

    return `
      ${styles}
      <div class="page-header">
        <h1>User Profile</h1>
        <p>Personal details, role credentials, and contact information.</p>
      </div>

      <div class="profile-layout">
        <!-- Left Column: Avatar Card -->
        <div class="card" style="text-align:center; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2.5rem 1rem;">
          <div class="avatar" style="width:110px; height:110px; font-size:2.5rem; margin-bottom: 1.25rem; box-shadow: 0 10px 25px rgba(37,99,235,0.15);">
            ${this._escapeHtml(displayName.trim().charAt(0).toUpperCase() || 'U')}
          </div>
          <h2 style="font-size:1.4rem; font-weight:800; color:var(--color-navy-dark, #0F172A); margin-bottom: 0.25rem;">${this._escapeHtml(displayName)}</h2>
          <span class="role-badge ${this._escapeHtml(user.role.toLowerCase().replace('_', '-'))}" style="margin-bottom: 1rem;">${this._escapeHtml(user.role.replace('_', ' '))}</span>
          <div class="profile-email-pill">
            <i data-lucide="mail" style="width:13px; height:13px; flex-shrink:0;" aria-hidden="true"></i>
            <span class="profile-email-text" title="${this._escapeHtml(displayEmail)}">${this._escapeHtml(displayEmail)}</span>
            <button type="button" onclick="ProfileView.copyEmail(authService.getCurrentUser()?.email || '')" style="background:none; border:none; cursor:pointer; color:var(--color-primary, #1D4ED8); padding:0; display:flex; flex-shrink:0;" title="Copy Email" aria-label="Copy Email">
              <i data-lucide="copy" style="width:13px; height:13px;" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <!-- Right Column: Details Card -->
        <div class="card profile-details-card">
          <div class="card-header" style="border-bottom: 1px solid var(--color-border, #E2E8F0); padding-bottom: 1rem; margin-bottom: 1rem;">
            <h3 class="card-title" style="display:flex; align-items:center; gap:0.5rem; margin:0;"><i data-lucide="user-circle"></i> Profile Information</h3>
          </div>

          <div class="profile-info-grid">
            <div class="info-group">
              <label>Institution</label>
              <p>POORNIMA GROUP OF COLLEGE</p>
            </div>
            <div class="info-group">
              <label>Contact Phone</label>
              <p>${this._escapeHtml(contactPhone)}</p>
            </div>

            ${roleDetails}
          </div>

          <div style="margin-top: 2rem; padding-top: 1.5rem; border-top: 1px dashed var(--color-border, #E2E8F0);">
            <div class="info-group" style="display:flex; align-items:center; gap: 0.75rem;">
              <div style="background: rgba(16, 185, 129, 0.1); padding: 0.75rem; border-radius: 50%; color: var(--color-success, #10B981);">
                <i data-lucide="shield-check"></i>
              </div>
              <div>
                <label>Security Status</label>
                <p style="color:var(--color-success, #10B981); font-size:0.95rem;">Session Active — Authenticated</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
};

window.ProfileView = ProfileView;
