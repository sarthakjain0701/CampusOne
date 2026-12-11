/* ==========================================================================
   CAMPUSONE — STUDENT PORTAL DASHBOARD (ERP & LMS WORKSPACES)
   Poornima Group of College
   Presentation layer adapting strictly to existing Student services & data.
   ========================================================================== */

const DashboardStudent = {
  erpLoaded: false,
  lmsLoaded: false,
  _isFetchingProfile: false,
  _isFetchingErp: false,
  _isFetchingLms: false,
  _loadedForUid: null,

  loading: {
    student: true,
    attendance: true,
    library: true,
    timetable: true,
    exams: true,
    lms: false
  },

  errors: {
    student: false,
    attendance: false,
    library: false,
    timetable: false,
    exams: false,
    lms: false
  },

  myStudent: null,
  attendanceStats: null,
  subjectStats: null,
  libraryStats: null,
  todaySlots: [],
  todayTimetableDay: '',
  upcomingExams: [],
  examPeriodCount: null,
  nextExamInfo: null,
  lmsCourses: [],
  lmsResources: [],
  whatIfResult: null,
  profileMissing: false,

  resetSessionState() {
    this.erpLoaded = false;
    this.lmsLoaded = false;
    this._isFetchingProfile = false;
    this._isFetchingErp = false;
    this._isFetchingLms = false;
    this._loadedForUid = null;
    this.loading = {
      student: true,
      attendance: true,
      library: true,
      timetable: true,
      exams: true,
      lms: false
    };
    this.errors = {
      student: false,
      attendance: false,
      library: false,
      timetable: false,
      exams: false,
      lms: false
    };
    this.myStudent = null;
    this.attendanceStats = null;
    this.subjectStats = null;
    this.libraryStats = null;
    this.todaySlots = [];
    this.todayTimetableDay = '';
    this.upcomingExams = [];
    this.examPeriodCount = null;
    this.nextExamInfo = null;
    this.lmsCourses = [];
    this.lmsResources = [];
    this.whatIfResult = null;
    this.profileMissing = false;
    if (window.ProfileView && window.ProfileView.resetSessionState) {
      window.ProfileView.resetSessionState();
    }
  },

  afterRender() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;

    const uidKey = String(user.uid || user.id || user.email || '');
    if (this._loadedForUid && this._loadedForUid !== uidKey) {
      this.resetSessionState();
    }
    this._loadedForUid = uidKey;

    const ws = (window.App && window.App.getStudentWorkspace) ? window.App.getStudentWorkspace() : 'erp';

    if (!this.myStudent && !this._isFetchingProfile) {
      this.ensureProfileAndLoadWorkspace(user, ws);
    } else if (ws === 'erp' && !this.erpLoaded && !this._isFetchingErp && !this._isFetchingProfile) {
      this.loadErpData(user);
    } else if (ws === 'lms' && !this.lmsLoaded && !this._isFetchingLms && !this._isFetchingProfile) {
      this.loadLmsData(user);
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
  },

  async ensureProfileAndLoadWorkspace(user, ws) {
    if (this._isFetchingProfile) return;
    this._isFetchingProfile = true;
    this.loading.student = true;
    this.errors.student = false;

    try {
      await this.fetchStudentData(user);
    } catch (err) {
      console.error('Fatal error loading student:', err);
      this.errors.student = true;
      this.loading.student = false;
    } finally {
      this._isFetchingProfile = false;
    }

    const activeWs = (window.App && window.App.getStudentWorkspace) ? window.App.getStudentWorkspace() : ws;
    if (activeWs === 'lms') {
      await this.loadLmsData(user);
    } else {
      await this.loadErpData(user);
    }
  },

  async loadErpData(user) {
    if (this._isFetchingErp) return;
    this._isFetchingErp = true;
    this.loading.attendance = true;
    this.loading.library = true;
    this.loading.timetable = true;
    this.loading.exams = true;
    this.errors.attendance = false;
    this.errors.library = false;
    this.errors.timetable = false;
    this.errors.exams = false;
    this._safeRefreshView();

    try {
      await Promise.allSettled([
        this.fetchAttendance(this.myStudent),
        this.fetchLibrary(user),
        this.fetchTodayTimetable(this.myStudent),
        this.fetchUpcomingExams(this.myStudent, user)
      ]);
      this.erpLoaded = true;
    } finally {
      this._isFetchingErp = false;
      this._safeRefreshView();
    }
  },

  async loadLmsData() {
    if (this._isFetchingLms) return;
    this._isFetchingLms = true;
    this.loading.lms = true;
    this.errors.lms = false;
    this._safeRefreshView();

    try {
      if (window.DigitalLearningView) {
        if (!window.DigitalLearningView.initialized) {
          await window.DigitalLearningView.fetchData();
        } else if (window.DigitalLearningView._isFetching) {
          // Wait briefly if already in flight without triggering a second request
          await new Promise(resolve => {
            const started = Date.now();
            const check = () => {
              if (!window.DigitalLearningView._isFetching || Date.now() - started > 10500) {
                resolve();
              } else {
                setTimeout(check, 120);
              }
            };
            check();
          });
        }

        if (window.DigitalLearningView.error) {
          this.errors.lms = true;
        } else {
          const allSubs = window.DigitalLearningView.subjects || [];
          const st = this.myStudent;
          this.lmsCourses = (st && st.department && st.semester && !this.profileMissing)
            ? allSubs.filter(s => s.department === st.department && Number(s.semester) === Number(st.semester))
            : allSubs;
          this.lmsResources = (window.DigitalLearningView.allResources || []).filter(r => r && r.status === 'ACTIVE');
          this.lmsLoaded = true;
        }
      } else {
        this.errors.lms = true;
      }
    } catch (err) {
      console.error('LMS dashboard load error:', err);
      this.errors.lms = true;
    } finally {
      this.loading.lms = false;
      this._isFetchingLms = false;
      this._safeRefreshView();
    }
  },

  retryErp() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    this.erpLoaded = false;
    if (!this.myStudent || this.errors.student) {
      this.myStudent = null;
      this.ensureProfileAndLoadWorkspace(user, 'erp');
    } else {
      this.loadErpData(user);
    }
  },

  retryLms() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    this.lmsLoaded = false;
    if (window.DigitalLearningView) {
      window.DigitalLearningView.initialized = false;
      window.DigitalLearningView.error = null;
    }
    this.loadLmsData(user);
  },

  fetchData() {
    this.retryErp();
  },

  _safeRefreshView() {
    if (window.App && window.App.currentView === 'dashboard') {
      const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
      if (user && user.role === 'STUDENT') {
        App.renderCurrentView();
      }
    }
  },

  async fetchStudentData(user) {
    let student = {
      id: user.uid || user.id || 'STU001',
      name: user.name || user.displayName || 'Student',
      email: user.email,
      department: 'N/A',
      semester: 1,
      section: 'A'
    };

    try {
      const fetchPromise = (async () => {
        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          const resolvedStudent = await studentService.resolveStudentProfile(user);
          if (resolvedStudent) {
            student = resolvedStudent;
            this.profileMissing = false;
          } else {
            this.profileMissing = true;
          }
        } else {
          const db = window.FirebaseService ? window.FirebaseService.db : null;
          if (db) {
            let found = false;
            if (user.email) {
              try {
                const authDoc = await db.collection('authorizedUsers').doc(user.email.toLowerCase().trim()).get();
                if (authDoc.exists) {
                  student = { id: authDoc.id, email: authDoc.id, ...authDoc.data() };
                  this.profileMissing = false;
                  found = true;
                }
              } catch (e) {
                console.warn('Dashboard fallback: authorizedUsers lookup failed', e);
              }
            }
            if (!found) {
              this.profileMissing = true;
            }
          } else {
            this.profileMissing = true;
          }
        }
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);

      this.myStudent = student;
      this.loading.student = false;
      this._safeRefreshView();
    } catch (err) {
      console.error('Student fetch error', err);
      this.myStudent = student;
      this.errors.student = true;
      this.loading.student = false;
      this._safeRefreshView();
    }
  },

  async fetchAttendance(student) {
    if (!student || this.profileMissing) {
      this.attendanceStats = { percentage: 0, total: 0, present: 0, absent: 0, status: 'N/A' };
      this.subjectStats = [];
      this.loading.attendance = false;
      this._safeRefreshView();
      return;
    }
    try {
      const fetchPromise = (async () => {
        const db = window.FirebaseService ? window.FirebaseService.db : null;
        if (!db) throw new Error('No Firestore instance');

        let subjects = [];
        if (student.department && student.semester) {
          const subSnap = await db.collection('subjects')
            .where('department', '==', student.department)
            .where('semester', '==', Number(student.semester))
            .get();
          subjects = subSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        } else {
          const subSnap = await db.collection('subjects').get();
          subjects = subSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        }

        const attSnap = await db.collection('attendance').where('studentId', '==', student.id).get();
        const records = attSnap.docs.map(d => d.data());

        const totalClasses = records.length;
        const totalPresent = records.filter(a => a.status === 'PRESENT').length;
        const totalPercentage = totalClasses > 0 ? Math.round((totalPresent / totalClasses) * 100) : 0;

        this.attendanceStats = {
          total: totalClasses,
          present: totalPresent,
          absent: totalClasses - totalPresent,
          percentage: totalPercentage,
          status: totalPercentage >= 75 ? 'Good' : 'Low'
        };

        const subStats = [];
        let subjectsToDisplay = subjects;
        if (!student.department) {
          subjectsToDisplay = subjects.filter(s => records.some(r => r.subjectId === s.id));
        }

        for (const sub of subjectsToDisplay) {
          const subRecords = records.filter(r => r.subjectId === sub.id);
          const sTotal = subRecords.length;
          const sPresent = subRecords.filter(r => r.status === 'PRESENT').length;
          subStats.push({
            id: sub.id,
            name: sub.name,
            code: sub.code,
            percentage: sTotal > 0 ? Math.round((sPresent / sTotal) * 100) : 0,
            status: (sTotal > 0 && Math.round((sPresent / sTotal) * 100) >= 75) ? 'Good' : 'Low',
            hasData: sTotal > 0
          });
        }
        this.subjectStats = subStats;
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);

      this.loading.attendance = false;
      this._safeRefreshView();
    } catch (err) {
      console.error('Attendance fetch error', err);
      this.errors.attendance = true;
      this.loading.attendance = false;
      this._safeRefreshView();
    }
  },

  async fetchLibrary(user) {
    try {
      const fetchPromise = (async () => {
        const db = window.FirebaseService ? window.FirebaseService.db : null;
        if (!db) throw new Error('No Firestore instance');

        const userEmail = (user.email || '').toLowerCase().trim();

        const [transSnapshot, fineSnapshot] = await Promise.all([
          db.collection('libraryTransactions').where('memberEmail', '==', userEmail).get().catch(() => ({ docs: [] })),
          db.collection('libraryFines').where('memberEmail', '==', userEmail).where('status', '==', 'PENDING').get().catch(() => ({ docs: [] }))
        ]);

        const transactions = transSnapshot.docs.map(d => d.data());
        const fines = fineSnapshot.docs.map(d => d.data());

        const issued = transactions.filter(r => r.status !== 'RETURNED').length;
        const overdue = transactions.filter(r => r.status === 'OVERDUE' || (r.status === 'ISSUED' && new Date(r.dueDate) < new Date())).length;
        const fineTotal = fines.reduce((sum, r) => sum + (r.amount || 0), 0);

        this.libraryStats = { issued, overdue, fine: fineTotal };
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);

      this.loading.library = false;
      this._safeRefreshView();
    } catch (err) {
      console.error('Library fetch error', err);
      this.errors.library = true;
      this.loading.library = false;
      this._safeRefreshView();
    }
  },

  async fetchTodayTimetable(student) {
    const todayDate = new Date();
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = days[todayDate.getDay()];
    const todayIso = todayDate.toISOString().split('T')[0];
    this.todayTimetableDay = todayName;

    if (!student || this.profileMissing) {
      this.todaySlots = [];
      this.loading.timetable = false;
      return;
    }

    try {
      const fetchPromise = (async () => {
        let classes = [];
        let subjects = [];
        let facultyList = [];

        if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
          classes = await classService.getClassesFromFirestore().catch(() => []);
        }
        if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
          subjects = await subjectService.getSubjectsFromFirestore().catch(() => []);
        }
        if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
          facultyList = await facultyService.getFacultyFromFirestore().catch(() => []);
        }

        const classObj = classes.find(c =>
          c.department === student.department &&
          Number(c.semester) === Number(student.semester) &&
          c.section === student.section
        );
        const sectionId = classObj ? classObj.id : (student.classId || 'CLS001');
        const academicYear = student.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025-26';

        let slots = [];
        if (typeof MasterTimetableService !== 'undefined' && MasterTimetableService.getScheduleForDate) {
          try {
            const resolved = await MasterTimetableService.getScheduleForDate(sectionId, todayIso, academicYear);
            if (Array.isArray(resolved) && resolved.length > 0) {
              slots = resolved;
            }
          } catch (e) {
            // Fall through to TimetableService below
          }
        }

        if (slots.length === 0 && typeof TimetableService !== 'undefined' && TimetableService.getAllTimetables) {
          const allWeekly = await TimetableService.getAllTimetables();
          slots = (allWeekly || []).filter(t =>
            (t.sectionId === sectionId || t.classId === sectionId) &&
            (t.status === 'ACTIVE' || !t.status) &&
            t.day &&
            t.day.toLowerCase() === todayName.toLowerCase()
          );
        }

        const enriched = slots
          .map(slot => {
            const sub = subjects.find(s => s.id === slot.subjectId);
            const fac = facultyList.find(f => f.id === slot.facultyId);
            return {
              subjectName: slot.subjectName || (sub ? sub.name : slot.subjectId) || 'Class Session',
              facultyName: slot.facultyName || (fac ? fac.name : '—'),
              startTime: slot.startTime || '—',
              endTime: slot.endTime || '—',
              room: slot.room || slot.roomNo || '—',
              status: slot.status || 'Scheduled'
            };
          })
          .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));

        this.todaySlots = enriched;
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);
      this.loading.timetable = false;
    } catch (err) {
      console.error('Today timetable fetch error:', err);
      this.errors.timetable = true;
      this.loading.timetable = false;
    }
  },

  async fetchUpcomingExams(student) {
    try {
      const fetchPromise = (async () => {
        if (typeof ExamFormService === 'undefined' || !ExamFormService.getExamPeriods) {
          this.upcomingExams = [];
          this.examPeriodCount = null;
          this.nextExamInfo = null;
          return;
        }
        const periods = await ExamFormService.getExamPeriods();
        const openOrUpcoming = (periods || []).filter(p =>
          p && (p.status === 'OPEN' || p.status === 'UPCOMING' || p.status === 'ACTIVE')
        );
        const sorted = openOrUpcoming.toSorted((a, b) =>
          String(a.startDate || a.examDate || '').localeCompare(String(b.startDate || b.examDate || ''))
        );
        this.upcomingExams = sorted;
        this.examPeriodCount = sorted.length;
        this.nextExamInfo = sorted[0] || null;
      })();

      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), 10000));
      await Promise.race([fetchPromise, timeoutPromise]);
      this.loading.exams = false;
    } catch (err) {
      console.error('Upcoming exams fetch error:', err);
      this.errors.exams = true;
      this.loading.exams = false;
    }
  },

  runWhatIf() {
    if (!this.attendanceStats || !window.CampusIntelligenceService) return;
    const addPresentEl = document.getElementById('whatif-present');
    const addAbsentEl = document.getElementById('whatif-absent');
    const targetEl = document.getElementById('whatif-target');

    const addPresent = Math.max(0, parseInt(addPresentEl ? addPresentEl.value : '0', 10) || 0);
    const addAbsent = Math.max(0, parseInt(addAbsentEl ? addAbsentEl.value : '0', 10) || 0);
    const target = Math.min(99, Math.max(1, parseInt(targetEl ? targetEl.value : '75', 10) || 75));

    this.whatIfResult = window.CampusIntelligenceService.calculateWhatIfScenario(
      this.attendanceStats.total,
      this.attendanceStats.present,
      addPresent,
      addAbsent,
      target
    );
    this._safeRefreshView();
  },

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _getFileBadgeInfo(res) {
    const file = String((res && (res.fileName || res.fileUrl || res.url)) || '').toLowerCase();
    const rType = String((res && res.resourceType) || '').toUpperCase();
    if (file.endsWith('.pdf')) return { label: 'PDF', icon: 'file-text' };
    if (file.endsWith('.doc') || file.endsWith('.docx')) return { label: 'DOCX', icon: 'file-text' };
    if (file.endsWith('.ppt') || file.endsWith('.pptx')) return { label: 'PPTX', icon: 'presentation' };
    if (rType.includes('VIDEO') || file.endsWith('.mp4') || file.endsWith('.webm') || file.includes('youtube.com') || file.includes('youtu.be')) {
      return { label: 'VIDEO', icon: 'play-circle' };
    }
    if (file.startsWith('http://') || file.startsWith('https://')) return { label: 'LINK', icon: 'external-link' };
    return { label: rType || 'FILE', icon: 'file' };
  },

  _computeDeadlineStatus(rawDate, isCompleted = false) {
    if (isCompleted) return { label: 'Completed', cls: 'stu-deadline-pill--completed' };
    const dateStr = String(rawDate || '').split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];
    if (dateStr < todayStr) return { label: 'Overdue', cls: 'stu-deadline-pill--overdue' };
    if (dateStr === todayStr) return { label: 'Due Today', cls: 'stu-deadline-pill--today' };
    return { label: 'Upcoming', cls: 'stu-deadline-pill--upcoming' };
  },

  render() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) {
      return `<div class="card" style="padding:2rem; text-align:center;">Please log in to view the dashboard.</div>`;
    }

    const ws = (window.App && window.App.getStudentWorkspace) ? window.App.getStudentWorkspace() : 'erp';
    return ws === 'lms' ? this.renderLmsDashboard(user) : this.renderErpDashboard(user);
  },

  renderErpDashboard(user) {
    const rawName = (this.myStudent && !this.profileMissing && this.myStudent.name)
      ? this.myStudent.name
      : (user.name || user.displayName || 'Student');
    const studentName = this._escapeHtml(rawName);
    const firstName = this._escapeHtml(String(rawName).split(' ')[0]);

    // Stat 1: Attendance
    let attValueHtml = `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`;
    let attNote = 'Checking attendance records...';
    if (!this.loading.attendance) {
      if (this.errors.attendance) {
        attValueHtml = `<span class="stu-stat-value--unavailable">Error</span>`;
        attNote = 'Unable to load attendance.';
      } else if (this.profileMissing) {
        attValueHtml = `<span class="stu-stat-value--unavailable">Unavailable</span>`;
        attNote = 'Student profile not linked.';
      } else if (this.attendanceStats) {
        attValueHtml = `${this.attendanceStats.percentage}%`;
        attNote = `Overall attendance (${this.attendanceStats.present}/${this.attendanceStats.total} classes)`;
      }
    }

    // Stat 2: Upcoming Exams
    let examValueHtml = `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`;
    let examNote = 'Checking exam schedule...';
    if (!this.loading.exams) {
      if (this.errors.exams || this.examPeriodCount === null) {
        examValueHtml = `<span class="stu-stat-value--unavailable">Unavailable</span>`;
        examNote = 'Exam schedule could not be verified.';
      } else if (this.examPeriodCount === 0) {
        examValueHtml = '0';
        examNote = 'No upcoming exam periods active.';
      } else {
        examValueHtml = `${this.examPeriodCount}`;
        const nextTitle = this.nextExamInfo ? this._escapeHtml(this.nextExamInfo.name || 'Exam Period') : 'Exam Period';
        const nextDate = this.nextExamInfo && (this.nextExamInfo.startDate || this.nextExamInfo.examDate)
          ? ` (${this._escapeHtml(this.nextExamInfo.startDate || this.nextExamInfo.examDate)})`
          : '';
        examNote = `Next: ${nextTitle}${nextDate}`;
      }
    }

    // Stat 3: Pending Fees (Honest unavailable — no fee backend exists)
    const feeValueHtml = `<span class="stu-stat-value--unavailable">Unavailable</span>`;
    const feeNote = 'Fee management backend not configured.';

    // Stat 4: Library Status
    let libValueHtml = `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`;
    let libNote = 'Checking library account...';
    if (!this.loading.library) {
      if (this.errors.library) {
        libValueHtml = `<span class="stu-stat-value--unavailable">Unavailable</span>`;
        libNote = 'Unable to load library status.';
      } else {
        const l = this.libraryStats || { issued: 0, overdue: 0, fine: 0 };
        libValueHtml = `${l.issued} Issued`;
        libNote = `${l.overdue} Overdue · ₹${l.fine} Pending Fine`;
      }
    }

    // Today's Timetable Panel
    let timetableBodyHtml = '';
    if (this.loading.timetable) {
      timetableBodyHtml = `<div class="stu-state-box">Loading today's schedule...</div>`;
    } else if (this.errors.timetable) {
      timetableBodyHtml = `
        <div class="stu-state-box stu-state-box--error">
          <p style="margin:0 0 10px; font-weight:600;">Unable to load today's timetable.</p>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardStudent.retryErp()">
            <i data-lucide="refresh-cw" style="width:14px; height:14px;" aria-hidden="true"></i> Retry
          </button>
        </div>
      `;
    } else if (!this.todaySlots || this.todaySlots.length === 0) {
      timetableBodyHtml = `
        <div class="stu-state-box">
          <i data-lucide="calendar-check" style="width:28px; height:28px; margin-bottom:6px; opacity:0.65;" aria-hidden="true"></i>
          <div style="font-weight:700; color:#071D49;">No classes scheduled today.</div>
          <div style="font-size:0.82rem; margin-top:4px;">Check the full weekly schedule for upcoming sessions.</div>
        </div>
      `;
    } else {
      timetableBodyHtml = `
        <div class="table-container" role="region" aria-label="Today's Timetable" tabindex="0">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Subject</th>
                <th scope="col">Faculty</th>
                <th scope="col">Room</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              ${this.todaySlots.map(slot => `
                <tr>
                  <td style="white-space:nowrap; font-weight:700;">${this._escapeHtml(slot.startTime)} – ${this._escapeHtml(slot.endTime)}</td>
                  <td style="font-weight:700; color:#071D49;">${this._escapeHtml(slot.subjectName)}</td>
                  <td>${this._escapeHtml(slot.facultyName)}</td>
                  <td>${this._escapeHtml(slot.room)}</td>
                  <td><span class="status-badge active">${this._escapeHtml(slot.status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Subject Breakdown + Campus Intelligence
    let subjectAndIntelHtml = '';
    if (this.loading.attendance) {
      subjectAndIntelHtml = `<div class="stu-state-box">Loading attendance breakdown & Campus Intelligence...</div>`;
    } else if (this.errors.attendance) {
      subjectAndIntelHtml = `
        <div class="stu-state-box stu-state-box--error">
          <p style="margin:0 0 10px; font-weight:600;">Unable to load attendance analytics.</p>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardStudent.retryErp()">Retry</button>
        </div>
      `;
    } else if (this.profileMissing) {
      subjectAndIntelHtml = `
        <div class="stu-state-box">
          <div style="font-weight:700; color:#071D49;">No Student Profile Linked</div>
          <div style="font-size:0.84rem; margin-top:4px;">Attendance breakdown and Campus Intelligence will appear once your profile is linked.</div>
        </div>
      `;
    } else {
      const subs = this.subjectStats || [];
      const projection = (this.attendanceStats && this.attendanceStats.total > 0 && window.CampusIntelligenceService)
        ? window.CampusIntelligenceService.calculateProjection(this.attendanceStats.total, this.attendanceStats.present, 5)
        : null;
      const signals = (this.attendanceStats && this.attendanceStats.total > 0 && window.CampusIntelligenceService)
        ? window.CampusIntelligenceService.generateStudentSignals(this.attendanceStats)
        : [];

      subjectAndIntelHtml = `
        <div style="display:flex; flex-direction:column; gap:14px;">
          ${subs.length === 0 ? `
            <div class="stu-state-box">Analytics will appear once subject attendance records exist.</div>
          ` : subs.map(s => `
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px;">
                <span style="font-size:0.9rem; font-weight:700; color:#071D49;">${this._escapeHtml(s.name || '—')} <small style="color:#64748B; font-weight:500;">(${this._escapeHtml(s.code || '—')})</small></span>
                <span style="font-size:0.88rem; font-weight:800; color:${s.percentage >= 75 ? '#047857' : '#B45309'};">${s.percentage}%</span>
              </div>
              <div style="width:100%; height:8px; background:#E2E8F0; border-radius:999px; overflow:hidden;">
                <div style="height:100%; border-radius:999px; width:${s.percentage}%; background:${s.percentage >= 75 ? '#10B981' : '#F59E0B'};"></div>
              </div>
            </div>
          `).join('')}

          ${projection ? `
            <div style="margin-top:8px; padding:14px; border-radius:14px; background:#F8FBFF; border:1px solid #BFDBFE;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
                <strong style="font-size:0.86rem; color:#071D49; text-transform:uppercase;">Campus Intelligence Projection (+5 Classes)</strong>
                <span style="font-size:0.8rem; font-weight:700; color:#1D4ED8;">Current: ${projection.current}%</span>
              </div>
              <div style="display:flex; gap:18px; flex-wrap:wrap; font-size:0.86rem;">
                <span>Best case: <strong style="color:#047857;">${projection.bestCase}%</strong></span>
                <span>Worst case: <strong style="color:#DC2626;">${projection.worstCase}%</strong></span>
              </div>
              ${signals && signals.length > 0 ? signals.map(sig => `
                <div style="margin-top:10px; padding-top:10px; border-top:1px solid #DCE5F0; font-size:0.82rem; color:#334155;">
                  <strong>${this._escapeHtml(sig.title)}</strong> (${this._escapeHtml(sig.severity)}) — ${this._escapeHtml(sig.suggestedAction)}
                </div>
              `).join('') : ''}
              <div style="margin-top:12px; padding-top:10px; border-top:1px solid #DCE5F0;">
                <div style="font-size:0.8rem; font-weight:700; color:#071D49; margin-bottom:6px;">What-If Simulator</div>
                <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                  <input id="whatif-present" type="number" min="0" placeholder="+Present" aria-label="Additional present classes" style="width:96px; padding:0 10px;">
                  <input id="whatif-absent" type="number" min="0" placeholder="+Absent" aria-label="Additional absent classes" style="width:96px; padding:0 10px;">
                  <input id="whatif-target" type="number" min="1" max="99" value="75" aria-label="Target attendance percentage" style="width:86px; padding:0 10px;">
                  <button type="button" class="btn btn-primary btn-sm" onclick="DashboardStudent.runWhatIf()">Simulate</button>
                </div>
                ${this.whatIfResult ? `
                  <div style="margin-top:8px; font-size:0.82rem; color:#071D49;">
                    Projected: <strong>${this.whatIfResult.projectedPercentage}%</strong> (${this._escapeHtml(this.whatIfResult.scenarioType)}) · Classes needed for ${this.whatIfResult.targetPercentage}%: <strong>${this.whatIfResult.additionalRequiredForTarget}</strong>
                  </div>
                ` : ''}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    // Academic Overview Fields (§19 — real student profile data only)
    const stu = this.myStudent || {};
    const programme = (!this.profileMissing && (stu.programme || stu.course || stu.degree)) ? (stu.programme || stu.course || stu.degree) : 'Unavailable';
    const department = (!this.profileMissing && stu.department) ? stu.department : '—';
    const semester = (!this.profileMissing && stu.semester) ? `Semester ${stu.semester}` : '—';
    const section = (!this.profileMissing && stu.section) ? stu.section : '—';
    const rollNumber = (!this.profileMissing && (stu.rollNumber || stu.rollNo))
      ? (stu.rollNumber || stu.rollNo)
      : '—';
    const registrationNumber = (!this.profileMissing && (stu.registrationNumber || stu.registrationNo || stu.regNo))
      ? (stu.registrationNumber || stu.registrationNo || stu.regNo)
      : '—';
    const academicYear = stu.academicYear || stu.enrollmentYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025-26';

    // Recent Academic Activity (§20 — real student notifications)
    const notifications = (typeof notificationService !== 'undefined')
      ? notificationService.getNotifications(user).slice(0, 5)
      : [];

    return `
      <!-- ERP WELCOME BANNER -->
      <section class="stu-banner stu-erp-banner" aria-label="Student ERP Overview">
        <div class="stu-banner-copy">
          <div class="stu-banner-eyebrow">STUDENT ERP</div>
          <h1 class="stu-banner-title">Welcome to Campus Services</h1>
          <div class="stu-banner-greeting">Welcome back, ${firstName} (${studentName})</div>
          <p class="stu-banner-desc">
            Manage your academic records, attendance, examinations, fees and other campus services in one place.
          </p>
        </div>
      </section>

      <!-- 4-COLUMN ERP STATISTIC CARDS -->
      <section class="stu-stats-grid" aria-label="ERP Summary Statistics">
        <article class="stu-stat-card stu-stat-card--sky">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Attendance</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="check-circle-2"></i></span>
          </div>
          <div class="stu-stat-value">${attValueHtml}</div>
          <div class="stu-stat-note">${this._escapeHtml(attNote)}</div>
          <button type="button" class="stu-stat-btn" onclick="App.navigateTo('attendance-history')">
            <span>Attendance History</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>

        <article class="stu-stat-card stu-stat-card--lavender">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Upcoming Exams</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="calendar-clock"></i></span>
          </div>
          <div class="stu-stat-value">${examValueHtml}</div>
          <div class="stu-stat-note">${examNote}</div>
          <button type="button" class="stu-stat-btn" onclick="App.navigateTo('hall-ticket')">
            <span>Exam & Hall Ticket</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>

        <article class="stu-stat-card stu-stat-card--gold">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Pending Fees</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="wallet"></i></span>
          </div>
          <div class="stu-stat-value">${feeValueHtml}</div>
          <div class="stu-stat-note">${this._escapeHtml(feeNote)}</div>
        </article>

        <article class="stu-stat-card stu-stat-card--mint">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Library Status</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="book-marked"></i></span>
          </div>
          <div class="stu-stat-value">${libValueHtml}</div>
          <div class="stu-stat-note">${this._escapeHtml(libNote)}</div>
          <button type="button" class="stu-stat-btn" onclick="App.navigateTo('library')">
            <span>Open Library</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>
      </section>

      <!-- TWO-COLUMN ERP PANELS -->
      <div class="stu-panels-grid">
        <div class="stu-panel-col">
          <!-- TODAY'S TIMETABLE -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="calendar" aria-hidden="true"></i>
                Today's Timetable ${this.todayTimetableDay ? `<small style="font-size:0.78rem; color:#64748B; font-weight:600;">(${this._escapeHtml(this.todayTimetableDay)})</small>` : ''}
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.navigateTo('timetable')">
                <span>View Timetable</span>
                <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
              </button>
            </div>
            ${timetableBodyHtml}
          </section>

          <!-- ATTENDANCE BREAKDOWN & CAMPUS INTELLIGENCE -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="brain-circuit" aria-hidden="true"></i>
                Subject Attendance & Intelligence
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.navigateTo('attendance-history')">
                <i data-lucide="history" style="width:14px; height:14px;" aria-hidden="true"></i>
                <span>View History</span>
              </button>
            </div>
            ${subjectAndIntelHtml}
          </section>
        </div>

        <div class="stu-panel-col">
          <!-- EXAMINATION PANEL -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="award" aria-hidden="true"></i>
                Examination
              </h2>
            </div>
            <div class="stu-exam-actions-grid">
              <button type="button" class="stu-exam-action-card stu-exam-action-card--priority" onclick="App.navigateTo('hall-ticket')">
                <span class="stu-exam-action-icon" aria-hidden="true"><i data-lucide="ticket"></i></span>
                <span>
                  <span class="stu-exam-action-title">Hall Ticket</span>
                  <span class="stu-exam-action-sub">Download & Print A4</span>
                </span>
              </button>
              <button type="button" class="stu-exam-action-card stu-exam-action-card--priority" onclick="App.navigateTo('exam-results')">
                <span class="stu-exam-action-icon" aria-hidden="true"><i data-lucide="graduation-cap"></i></span>
                <span>
                  <span class="stu-exam-action-title">Examination Results</span>
                  <span class="stu-exam-action-sub">Semester Grades & SGPA</span>
                </span>
              </button>
              <button type="button" class="stu-exam-action-card" onclick="App.navigateTo('mid-term-marks')">
                <span class="stu-exam-action-icon" aria-hidden="true"><i data-lucide="file-spreadsheet"></i></span>
                <span>
                  <span class="stu-exam-action-title">Mid-Term Marks</span>
                  <span class="stu-exam-action-sub">Internal Assessments</span>
                </span>
              </button>
              <button type="button" class="stu-exam-action-card" onclick="App.navigateTo('exam-form')">
                <span class="stu-exam-action-icon" aria-hidden="true"><i data-lucide="file-text"></i></span>
                <span>
                  <span class="stu-exam-action-title">Exam Forms</span>
                  <span class="stu-exam-action-sub">Form & Schedule Info</span>
                </span>
              </button>
            </div>
          </section>

          <!-- ACADEMIC OVERVIEW -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="user-check" aria-hidden="true"></i>
                Academic Overview
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.navigateTo('digital-id')">
                <span>Digital ID</span>
              </button>
            </div>
            <dl class="stu-overview-dl">
              <div class="stu-overview-item">
                <dt>Programme</dt>
                <dd>${this._escapeHtml(programme)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Department</dt>
                <dd>${this._escapeHtml(department)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Semester</dt>
                <dd>${this._escapeHtml(semester)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Section</dt>
                <dd>${this._escapeHtml(section)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Roll Number</dt>
                <dd>${this._escapeHtml(rollNumber)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Registration Number</dt>
                <dd>${this._escapeHtml(registrationNumber)}</dd>
              </div>
              <div class="stu-overview-item">
                <dt>Academic Year</dt>
                <dd>${this._escapeHtml(academicYear)}</dd>
              </div>
            </dl>
          </section>

          <!-- RECENT ACADEMIC ACTIVITY -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="bell" aria-hidden="true"></i>
                Recent Academic Activity
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.navigateTo('notifications')">
                <span>View All</span>
              </button>
            </div>
            ${notifications.length === 0 ? `
              <div class="stu-state-box">No recent academic notices or updates.</div>
            ` : `
              <div class="stu-activity-list">
                ${notifications.map(n => `
                  <button type="button" class="stu-activity-item" onclick="App.handleNotificationClick('${this._escapeHtml(n.id)}', '${this._escapeHtml(n.relatedModule || '')}')">
                    <i data-lucide="${n.isRead ? 'bell' : 'bell-ring'}" style="width:18px; height:18px; color:var(--workspace-primary); margin-top:2px; flex-shrink:0;" aria-hidden="true"></i>
                    <span style="min-width:0; flex:1;">
                      <strong style="display:block; font-size:0.87rem; color:#071D49;">${this._escapeHtml(n.title || 'Academic Notice')}</strong>
                      <span style="display:block; font-size:0.8rem; color:#475569; margin-top:2px;">${this._escapeHtml(n.message || '')}</span>
                      <span style="display:block; font-size:0.72rem; color:#64748B; margin-top:4px;">${this._escapeHtml(n.createdAt || '')}${n.relatedModule ? ` · ${this._escapeHtml(n.relatedModule)}` : ''}</span>
                    </span>
                  </button>
                `).join('')}
              </div>
            `}
          </section>
        </div>
      </div>
    `;
  },

  renderLmsDashboard(user) {
    const rawName = (this.myStudent && !this.profileMissing && this.myStudent.name)
      ? this.myStudent.name
      : (user.name || user.displayName || 'Student');
    const firstName = this._escapeHtml(String(rawName).split(' ')[0]);

    const courses = this.lmsCourses || [];
    const resources = this.lmsResources || [];
    const assignmentResources = resources.filter(r => r.resourceType === 'ASSIGNMENT');
    const materialResources = resources.filter(r => r.resourceType !== 'ASSIGNMENT');

    // Upcoming Deadlines (real deadline / dueDate fields on ASSIGNMENT resources only)
    const assignmentDeadlines = assignmentResources
      .filter(r => r.dueDate || r.deadline || r.submissionDate)
      .map(r => {
        const sub = courses.find(s => s.id === r.subjectId);
        const rawDue = r.dueDate || r.deadline || r.submissionDate;
        const st = this._computeDeadlineStatus(rawDue, Boolean(r.isCompleted || r.submitted));
        return {
          id: r.id,
          title: r.title || 'Assignment',
          subjectName: sub ? sub.name : 'Course',
          dueText: String(rawDue).split('T')[0],
          statusLabel: st.label,
          statusCls: st.cls
        };
      })
      .slice(0, 5);

    const recentMaterials = resources
      .toSorted((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')))
      .slice(0, 6);

    const facultyTypes = ['NOTES', 'BOOK', 'ASSIGNMENT', 'TUTE', 'OTHER'];
    const labResources = resources.filter(r => !facultyTypes.includes(r.resourceType)).slice(0, 4);

    let coursesValueHtml = this.loading.lms
      ? `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`
      : (this.errors.lms ? `<span class="stu-stat-value--unavailable">Unavailable</span>` : `${courses.length}`);
    let assignValueHtml = this.loading.lms
      ? `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`
      : (this.errors.lms ? `<span class="stu-stat-value--unavailable">Unavailable</span>` : `${assignmentResources.length}`);
    let materialsValueHtml = this.loading.lms
      ? `<span style="font-size:0.95rem; color:#64748B;">Loading...</span>`
      : (this.errors.lms ? `<span class="stu-stat-value--unavailable">Unavailable</span>` : `${materialResources.length}`);

    return `
      <!-- LMS WELCOME BANNER -->
      <section class="stu-banner stu-lms-banner" aria-label="Student LMS Learning Space">
        <div class="stu-banner-copy">
          <div class="stu-banner-eyebrow">STUDENT LMS</div>
          <h1 class="stu-banner-title">Welcome to Your Learning Space</h1>
          <div class="stu-banner-greeting">Ready to learn, ${firstName}?</div>
          <p class="stu-banner-desc">
            Access your courses, study materials, assignments, lab resources and track your learning progress.
          </p>
        </div>
        <div class="stu-lms-illustration" aria-hidden="true">
          <svg viewBox="0 0 180 140" width="170" height="136" fill="none">
            <rect x="18" y="34" width="112" height="74" rx="12" fill="#FFFFFF" stroke="#0F766E" stroke-width="3"/>
            <rect x="30" y="46" width="88" height="44" rx="6" fill="#CCFBF1"/>
            <path d="M44 68 L62 56 L78 66 L102 52" stroke="#0F766E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="6" y="108" width="136" height="10" rx="5" fill="#0F766E"/>
            <circle cx="136" cy="40" r="24" fill="#FEF3C7" stroke="#D4AF37" stroke-width="2.5"/>
            <path d="M124 38 L136 32 L148 38 L136 44 Z" fill="#0F766E"/>
            <path d="M129 41 V48 C129 50 143 50 143 48 V41" stroke="#0F766E" stroke-width="2"/>
          </svg>
        </div>
      </section>

      ${this.errors.lms ? `
        <div class="stu-state-box stu-state-box--error" style="margin-bottom:20px;">
          <p style="margin:0 0 10px; font-weight:700;">Unable to load courses and learning resources.</p>
          <button type="button" class="btn btn-secondary btn-sm" onclick="DashboardStudent.retryLms()">
            <i data-lucide="refresh-cw" style="width:14px; height:14px;" aria-hidden="true"></i> Retry
          </button>
        </div>
      ` : ''}

      <!-- 4-COLUMN LMS STATISTIC CARDS -->
      <section class="stu-stats-grid" aria-label="LMS Summary Statistics">
        <article class="stu-stat-card stu-stat-card--teal">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Active Courses</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="book-open"></i></span>
          </div>
          <div class="stu-stat-value">${coursesValueHtml}</div>
          <div class="stu-stat-note">Assigned courses for your current semester.</div>
          <button type="button" class="stu-stat-btn" onclick="App.openStudentLmsSection('courses')">
            <span>Open My Courses</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>

        <article class="stu-stat-card stu-stat-card--lavender">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Assignments</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="clipboard-list"></i></span>
          </div>
          <div class="stu-stat-value">${assignValueHtml}</div>
          <div class="stu-stat-note">Published assignment sheets across your courses.</div>
          <button type="button" class="stu-stat-btn" onclick="App.openStudentLmsSection('assignments')">
            <span>View Assignments</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>

        <article class="stu-stat-card stu-stat-card--gold">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Study Materials</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="files"></i></span>
          </div>
          <div class="stu-stat-value">${materialsValueHtml}</div>
          <div class="stu-stat-note">Notes, books, tutes & laboratory manuals.</div>
          <button type="button" class="stu-stat-btn" onclick="App.openStudentLmsSection('materials')">
            <span>Browse Materials</span>
            <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
          </button>
        </article>

        <article class="stu-stat-card stu-stat-card--mint">
          <div class="stu-stat-top">
            <span class="stu-stat-label">Learning Progress</span>
            <span class="stu-stat-icon" aria-hidden="true"><i data-lucide="trending-up"></i></span>
          </div>
          <div class="stu-stat-value"><span class="stu-stat-value--unavailable">Unavailable</span></div>
          <div class="stu-stat-note">Course completion tracking is not enabled yet.</div>
        </article>
      </section>

      <div class="stu-panels-grid">
        <div class="stu-panel-col">
          <!-- MY COURSES -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="book-open" aria-hidden="true"></i>
                My Courses
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.openStudentLmsSection('courses')">
                <span>All Courses</span>
                <i data-lucide="arrow-right" style="width:14px; height:14px;" aria-hidden="true"></i>
              </button>
            </div>
            ${this.loading.lms ? `<div class="stu-state-box">Loading courses...</div>` : (courses.length === 0 ? `
              <div class="stu-state-box">No active courses found for your department and semester.</div>
            ` : `
              <div class="stu-courses-grid">
                ${courses.map(sub => {
                  const subCount = resources.filter(r => r.subjectId === sub.id).length;
                  const firstResWithFaculty = resources.find(r => r.subjectId === sub.id && (r.facultyName || r.uploadedBy));
                  const facText = sub.facultyName || (firstResWithFaculty ? (firstResWithFaculty.facultyName || firstResWithFaculty.uploadedBy) : '');
                  return `
                    <article class="stu-course-card">
                      <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                          <span class="stu-file-badge">${this._escapeHtml(sub.code || 'SUB')}</span>
                          <span style="font-size:0.76rem; font-weight:600; color:#64748B;">Sem ${this._escapeHtml(sub.semester || '—')}</span>
                        </div>
                        <h3 style="margin:0 0 6px; font-size:0.98rem; font-weight:800; color:#071D49;">${this._escapeHtml(sub.name || 'Course')}</h3>
                        ${facText ? `<div style="font-size:0.78rem; color:#475569; margin-bottom:4px;">Faculty: ${this._escapeHtml(facText)}</div>` : ''}
                        <div style="font-size:0.78rem; color:#0F766E; font-weight:700;">${subCount} Learning Resources</div>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" style="width:100%; justify-content:center;" onclick="App.openStudentLmsSection('courses', { subjectId: '${this._escapeHtml(sub.id)}' })">
                        <span>Open Course</span>
                      </button>
                    </article>
                  `;
                }).join('')}
              </div>
            `)}
          </section>

          <!-- RECENTLY ADDED MATERIALS -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="folder-open" aria-hidden="true"></i>
                Recently Added Materials
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.openStudentLmsSection('materials')">
                <span>Browse All</span>
              </button>
            </div>
            ${this.loading.lms ? `<div class="stu-state-box">Loading learning materials...</div>` : (recentMaterials.length === 0 ? `
              <div class="stu-state-box">No study materials have been uploaded yet for your courses.</div>
            ` : `
              <div class="stu-materials-grid">
                ${recentMaterials.map(r => {
                  const fInfo = this._getFileBadgeInfo(r);
                  const sub = courses.find(s => s.id === r.subjectId);
                  return `
                    <article class="stu-material-card">
                      <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                          <span class="stu-file-badge">
                            <i data-lucide="${fInfo.icon}" style="width:12px; height:12px;" aria-hidden="true"></i>
                            ${this._escapeHtml(fInfo.label)}
                          </span>
                          <span style="font-size:0.73rem; color:#64748B;">${this._escapeHtml(r.uploadedAt || '')}</span>
                        </div>
                        <h3 style="margin:0 0 4px; font-size:0.94rem; font-weight:700; color:#071D49;">${this._escapeHtml(r.title || 'Learning Resource')}</h3>
                        <div style="font-size:0.78rem; color:#0F766E; font-weight:600; margin-bottom:4px;">
                          ${this._escapeHtml(sub ? sub.name : (r.laboratoryName || r.resourceType || 'Resource'))}
                        </div>
                        <div style="font-size:0.76rem; color:#64748B;">
                          ${r.uploadedBy ? `Uploaded by ${this._escapeHtml(r.uploadedBy)}` : this._escapeHtml(r.resourceType || '')}
                        </div>
                      </div>
                      <div style="display:flex; gap:8px; padding-top:8px; border-top:1px solid #F1F5F9;">
                        <button type="button" class="btn btn-secondary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.openResourceModal('${this._escapeHtml(r.id)}')">
                          <i data-lucide="eye" style="width:14px; height:14px;" aria-hidden="true"></i> Open
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" style="flex:1; justify-content:center;" onclick="DigitalLearningView.downloadResource('${this._escapeHtml(r.id)}')">
                          <i data-lucide="download" style="width:14px; height:14px;" aria-hidden="true"></i> Download
                        </button>
                      </div>
                    </article>
                  `;
                }).join('')}
              </div>
            `)}
          </section>
        </div>

        <div class="stu-panel-col">
          <!-- UPCOMING DEADLINES -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="clock" aria-hidden="true"></i>
                Upcoming Deadlines
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.openStudentLmsSection('assignments')">
                <span>Assignments</span>
              </button>
            </div>
            ${this.loading.lms ? `<div class="stu-state-box">Checking assignment deadlines...</div>` : (assignmentDeadlines.length === 0 ? `
              <div class="stu-state-box">No assignment deadlines published for your courses.</div>
            ` : `
              <div class="stu-activity-list">
                ${assignmentDeadlines.map(d => `
                  <div class="stu-deadline-item">
                    <div style="min-width:0;">
                      <strong style="display:block; font-size:0.86rem; color:#071D49;">${this._escapeHtml(d.title)}</strong>
                      <span style="font-size:0.76rem; color:#64748B;">${this._escapeHtml(d.subjectName)} · Due ${this._escapeHtml(d.dueText)}</span>
                    </div>
                    <span class="stu-deadline-pill ${d.statusCls}">${this._escapeHtml(d.statusLabel)}</span>
                  </div>
                `).join('')}
              </div>
            `)}
          </section>

          <!-- LAB RESOURCES -->
          <section class="stu-panel">
            <div class="stu-panel-header">
              <h2 class="stu-panel-title">
                <i data-lucide="flask-conical" aria-hidden="true"></i>
                Lab Resources
              </h2>
              <button type="button" class="stu-link-btn" onclick="App.openStudentLmsSection('lab')">
                <span>All Lab Manuals</span>
              </button>
            </div>
            ${this.loading.lms ? `<div class="stu-state-box">Loading laboratory resources...</div>` : (labResources.length === 0 ? `
              <div class="stu-state-box">
                No laboratory manuals or guides published yet.
                <div style="margin-top:10px;">
                  <button type="button" class="btn btn-secondary btn-sm" onclick="App.openStudentLmsSection('lab')">Open Lab Resources</button>
                </div>
              </div>
            ` : `
              <div class="stu-activity-list">
                ${labResources.map(lr => `
                  <div class="stu-deadline-item">
                    <div style="min-width:0;">
                      <strong style="display:block; font-size:0.86rem; color:#071D49;">${this._escapeHtml(lr.title || 'Lab Material')}</strong>
                      <span style="font-size:0.75rem; color:#0F766E; font-weight:700;">${this._escapeHtml(lr.resourceType || 'LAB')}</span>
                      ${lr.laboratoryName ? `<span style="font-size:0.75rem; color:#64748B;"> · ${this._escapeHtml(lr.laboratoryName)}</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="DigitalLearningView.openResourceModal('${this._escapeHtml(lr.id)}')">View</button>
                  </div>
                `).join('')}
              </div>
            `)}
          </section>
        </div>
      </div>
    `;
  }
};

window.DashboardStudent = DashboardStudent;
