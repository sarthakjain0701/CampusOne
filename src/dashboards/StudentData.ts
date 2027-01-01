import { resetProfile } from "../erp/ProfileView"
import { router } from '../routing/router'
import { DashboardData, type User } from './session'

type Profile = Actor & {
  rollNo?: string; rollNumber?: string; registrationNo?: string; regNo?: string; academicYear?:string
}
type Summary = {percentage:number; total:number; present:number; absent:number; status:string}
type SubjectSummary = {id:string; name:string; code:string; status:string; percentage:number; hasData:boolean}
type Slot = {subjectName:string; facultyName:string; startTime:string; endTime:string; room:string; status:string}
type Course = {id:string; name?:string; code?:string; semester?:number|string}
type Material = Awaited<ReturnType<typeof LearningResourceService.getResourcesForSubjectsLazy>>[number]

async function withDeadline(request: Promise<void>) {
  let timer: number | undefined
  try {
    await Promise.race([request, new Promise<never>((_,reject) => {
      timer = window.setTimeout(() => reject(new Error('Request timed out')),10000)
    })])
  } finally {
    window.clearTimeout(timer)
  }
}

export class StudentData extends DashboardData {
  erpLoaded = false
  lmsLoaded = false
  _isFetchingProfile = false
  _isFetchingErp = false
  _isFetchingLms = false
  loading = {student:true, attendance:true, library:true, timetable:true, exams:true, lms:false}
  errors = {student:false, attendance:false, library:false, timetable:false, exams:false, lms:false}
  myStudent: Profile | null = null
  attendanceStats: Summary | null = null
  subjectStats: SubjectSummary[] | null = null
  libraryStats: {issued:number; overdue:number; fine:number} | null = null
  todaySlots: Slot[] = []
  todayTimetableDay = ''
  upcomingExams: DocumentFields[] = []
  examPeriodCount: number | null = null
  nextExamInfo: DocumentFields | null = null
  lmsCourses: Course[] = []
  lmsResources: Material[] = []
  whatIfResult: ReturnType<typeof CampusIntelligenceService.calculateWhatIfScenario> | null = null
  profileMissing = false

  resetSessionState() {
    this.retired = true
    if (studentDashboard === this) studentDashboard = new StudentData()
    resetProfile()
  }

  load(user: User) {
    const ws = router.getStudentWorkspace()
    if (!this.myStudent && !this._isFetchingProfile) {
      this.ensureProfileAndLoadWorkspace(user);
    } else if (ws === 'erp' && !this.erpLoaded && !this._isFetchingErp && !this._isFetchingProfile) {
      this.loadErpData(user);
    } else if (ws === 'lms' && !this.lmsLoaded && !this._isFetchingLms && !this._isFetchingProfile) {
      this.loadLmsData();
    }
  }

  async ensureProfileAndLoadWorkspace(user: User) {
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

    if (this.retired) return
    const activeWs = router.getStudentWorkspace();
    if (activeWs === 'lms') {
      await this.loadLmsData();
    } else {
      await this.loadErpData(user);
    }
  }

  async loadErpData(user: User) {
    if (this._isFetchingErp) return;
    this._isFetchingErp = true;
    this.loading.attendance = true;
    this.loading.library = true;
    this.loading.exams = true;
    this.errors.attendance = false;
    this.errors.library = false;
    this.errors.exams = false;
    this.refresh();

    try {
      await Promise.allSettled([
        this.fetchAttendance(this.myStudent),
        this.fetchLibrary(user),
        this.fetchUpcomingExams()
      ]);
      this.erpLoaded = true;
    } finally {
      this._isFetchingErp = false;
      this.refresh();
    }
  }

  async loadLmsData() {
    if (this._isFetchingLms) return;
    this._isFetchingLms = true;
    this.loading.lms = true;
    this.loading.timetable = true;
    this.errors.lms = false;
    this.errors.timetable = false;
    this.refresh();

    try {
      const timetablePromise = this.fetchTodayTimetable(this.myStudent);
      const st = this.myStudent;
      const db = window.FirebaseService ? window.FirebaseService.db : null;

      let allSubs: Course[] = [];
      if (db && st && st.department && !this.profileMissing) {
        try {
          const snap = await db.collection('subjects')
            .where('department', '==', st.department)
            .where('semester', '==', Number(st.semester || 1))
            .get();
          allSubs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (_) {}
      }
      if (this.retired) return
      if (allSubs.length === 0 && typeof subjectService !== 'undefined') {
        const fallback = subjectService.getSubjectsFromFirestore
          ? await subjectService.getSubjectsFromFirestore().catch(() => [])
          : (subjectService.getSubjects ? subjectService.getSubjects() : []);
        allSubs = ((st && st.department && st.semester && !this.profileMissing)
          ? fallback.filter(s => s.department === st.department && Number(s.semester) === Number(st.semester))
          : fallback).map(s => ({...s,id:s.id}));
      }

      if (this.retired) return
      this.lmsCourses = allSubs;
      const courseIds = allSubs.map(s => s.id).filter(Boolean);
      if (typeof LearningResourceService !== 'undefined' && LearningResourceService.getResourcesForSubjectsLazy) {
        this.lmsResources = await LearningResourceService.getResourcesForSubjectsLazy(courseIds, { limitPerChunk: 20 });
      } else {
        this.lmsResources = [];
      }
      this.lmsLoaded = true;
      await timetablePromise;
    } catch (err) {
      console.error('LMS dashboard load error:', err);
      this.errors.lms = true;
    } finally {
      this.loading.lms = false;
      this.loading.timetable = false;
      this._isFetchingLms = false;
      this.refresh();
    }
  }

  retryErp() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    this.erpLoaded = false;
    if (!this.myStudent || this.errors.student) {
      this.myStudent = null;
      this.ensureProfileAndLoadWorkspace(user);
    } else {
      this.loadErpData(user);
    }
  }

  retryLms() {
    const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
    if (!user) return;
    this.lmsLoaded = false;
    if (typeof LearningResourceService !== 'undefined' && LearningResourceService.clearCache) {
      LearningResourceService.clearCache();
    }
    this.loadLmsData();
  }

  fetchData() {
    this.retryErp();
  }

  async fetchStudentData(user: User) {
    let student: Profile = {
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

      await withDeadline(fetchPromise)

      this.myStudent = student;
      this.loading.student = false;
      this.refresh();
    } catch (err) {
      console.error('Student fetch error', err);
      this.myStudent = student;
      this.errors.student = true;
      this.loading.student = false;
      this.refresh();
    }
  }

  async fetchAttendance(student: Profile | null) {
    if (!student || this.profileMissing) {
      this.attendanceStats = { percentage: 0, total: 0, present: 0, absent: 0, status: 'N/A' };
      this.subjectStats = [];
      this.loading.attendance = false;
      this.refresh();
      return;
    }
    try {
      const fetchPromise = (async () => {
        const db = window.FirebaseService ? window.FirebaseService.db : null;
        if (!db) throw new Error('No Firestore instance');

        let subjects: DocumentFields[] = [];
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

        if (this.retired) return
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

      await withDeadline(fetchPromise)

      this.loading.attendance = false;
      this.refresh();
    } catch (err) {
      console.error('Attendance fetch error', err);
      this.errors.attendance = true;
      this.loading.attendance = false;
      this.refresh();
    }
  }

  async fetchLibrary(user: User) {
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

      await withDeadline(fetchPromise)

      this.loading.library = false;
      this.refresh();
    } catch (err) {
      console.error('Library fetch error', err);
      this.errors.library = true;
      this.loading.library = false;
      this.refresh();
    }
  }

  async fetchTodayTimetable(student: Profile | null) {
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
        let classes: DocumentFields[] = [];
        let subjects: DocumentFields[] = [];
        let facultyList: DocumentFields[] = [];

        if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
          classes = await classService.getClassesFromFirestore().catch(() => []);
        }
        if (this.retired) return
        if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
          subjects = await subjectService.getSubjectsFromFirestore().catch(() => []);
        }
        if (this.retired) return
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

        let slots: DocumentFields[] = [];
        if (this.retired) return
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

        if (this.retired) return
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

      await withDeadline(fetchPromise)
      this.loading.timetable = false;
    } catch (err) {
      console.error('Today timetable fetch error:', err);
      this.errors.timetable = true;
      this.loading.timetable = false;
    }
  }

  async fetchUpcomingExams() {
    if (this.profileMissing) {
      this.upcomingExams = [];
      this.examPeriodCount = null;
      this.nextExamInfo = null;
      this.loading.exams = false;
      return;
    }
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
          p &&
          (p.status === 'OPEN' || p.status === 'UPCOMING' || p.status === 'ACTIVE') &&
          !(ExamFormService.isExamPeriodExpired && ExamFormService.isExamPeriodExpired(p))
        );
        const sorted = openOrUpcoming.toSorted((a, b) =>
          String(a.startDate || a.examDate || '').localeCompare(String(b.startDate || b.examDate || ''))
        );
        this.upcomingExams = sorted;
        this.examPeriodCount = sorted.length;
        this.nextExamInfo = sorted[0] || null;
      })();

      await withDeadline(fetchPromise)
      this.loading.exams = false;
    } catch (err) {
      console.error('Upcoming exams fetch error:', err);
      this.errors.exams = true;
      this.loading.exams = false;
    }
  }

  runWhatIf() {
    if (!this.attendanceStats || !window.CampusIntelligenceService) return;
    const addPresentEl = document.querySelector<HTMLInputElement>('#whatif-present');
    const addAbsentEl = document.querySelector<HTMLInputElement>('#whatif-absent');
    const targetEl = document.querySelector<HTMLInputElement>('#whatif-target');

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
    this.refresh();
  }

  fileBadge(res:Material) {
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
  }

  deadlineStatus(rawDate:unknown, isCompleted = false) {
    if (isCompleted) return { label: 'Completed', cls: 'stu-deadline-pill--completed' };
    const dateStr = String(rawDate || '').split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];
    if (dateStr < todayStr) return { label: 'Overdue', cls: 'stu-deadline-pill--overdue' };
    if (dateStr === todayStr) return { label: 'Due Today', cls: 'stu-deadline-pill--today' };
    return { label: 'Upcoming', cls: 'stu-deadline-pill--upcoming' };
  }

}

export let studentDashboard = new StudentData()
