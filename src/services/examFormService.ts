/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - EXAM FORM SERVICE (FIRESTORE)
   ========================================================================== */

const ExamFormService = {
  TIMEZONE: 'Asia/Kolkata',

  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  getCurrentIstDateString(now = new Date()) {
    const dt = now instanceof Date ? now : new Date(now);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(dt);
    const map: Record<string,string> = {};
    parts.forEach(p => {
      if (p.type !== 'literal') map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  },

  getDeadlineCutoffMs(endDateInput: string) {
    if (endDateInput === null || endDateInput === undefined) return NaN;
    const raw = String(endDateInput).trim();
    if (!raw) return NaN;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return Date.parse(`${raw}T23:59:59.999+05:30`);
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(raw)) {
      return Date.parse(`${raw}+05:30`);
    }
    return Date.parse(raw);
  },

  isExamPeriodExpired(period: DocumentFields, now: number | Date = new Date()) {
    if (!period) return false;
    const nowTs = (now instanceof Date) ? now.getTime() : Number(now);
    if (!Number.isFinite(nowTs)) return false;

    if (typeof period.deadlineEpochMs === 'number' && Number.isFinite(period.deadlineEpochMs)) {
      return nowTs > period.deadlineEpochMs;
    }

    const rawEnd = period.endDate || period.deadline || period.lastDate;
    if (!rawEnd) return false;

    const cutoffMs = this.getDeadlineCutoffMs(rawEnd);
    if (Number.isFinite(cutoffMs)) {
      return nowTs > cutoffMs;
    }

    return this.getCurrentIstDateString(new Date(nowTs)) > String(rawEnd).trim();
  },

  getNextExpiryDelayMs(periods: DocumentFields[], now = new Date()) {
    const nowTs = (now instanceof Date) ? now.getTime() : Number(now);
    if (!Number.isFinite(nowTs) || !Array.isArray(periods)) return null;

    let minDelay = Infinity;
    for (const p of periods) {
      if (!p || p.status !== 'OPEN' || this.isExamPeriodExpired(p, nowTs)) continue;
      const cutoffMs = (typeof p.deadlineEpochMs === 'number' && Number.isFinite(p.deadlineEpochMs))
        ? p.deadlineEpochMs
        : this.getDeadlineCutoffMs(p.endDate || p.deadline || p.lastDate);
      if (Number.isFinite(cutoffMs) && cutoffMs >= nowTs) {
        const delay = (cutoffMs + 1) - nowTs;
        if (delay > 0 && delay < minDelay) {
          minDelay = delay;
        }
      }
    }

    if (!Number.isFinite(minDelay)) return null;
    // Clamp to max signed 32-bit setTimeout duration (~24.8 days)
    return Math.min(minDelay, 2147483647);
  },

  async getExamPeriods() {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('examPeriods').limit(100).get();
      return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  async getOpenExamPeriods() {
    const periods = await this.getExamPeriods();
    return periods.filter(p => (p.status === 'OPEN' || p.status === 'UPCOMING') && !this.isExamPeriodExpired(p));
  },

  async getAllSubmissions() {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('examForms').limit(200).get();
      return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  subscribeSubmissions(onUpdate: RowListener, viewId = 'exam-form-management') {
    if (!this.db || !window.RealtimeSyncService) return () => {};
    return window.RealtimeSyncService.registerListener(
      'examForms:admin-list',
      ({ onNext, onError }) => this.db!.collection('examForms').limit(200).onSnapshot(onNext, onError),
      {
        scope: 'VIEW',
        viewId,
        onData: (snap: DocumentFields) => {
          const rows = snap.docs.map((d: QueryDocument): DocumentFields => ({ id: d.id, ...d.data() }));
          if (typeof onUpdate === 'function') onUpdate(rows);
        },
        onError: () => {}
      }
    );
  },

  async getStudentExamForms(studentId: string, studentEmail: string | null = null) {
    if (!this.db) return [];
    const results = new Map<string, DocumentFields & { id: string }>();
    const cleanEmail = studentEmail ? String(studentEmail).toLowerCase().trim() : '';
    const cleanId = studentId ? String(studentId).trim() : '';

    try {
      if (cleanEmail) {
        const byEmail = await this.db.collection('examForms')
          .where('studentEmail', '==', cleanEmail)
          .limit(50)
          .get();
        byEmail.docs.forEach(d => results.set(d.id, { id: d.id, ...d.data() }));
      }
      if (cleanId) {
        const byId = await this.db.collection('examForms')
          .where('studentId', '==', cleanId)
          .limit(50)
          .get();
        byId.docs.forEach(d => results.set(d.id, { id: d.id, ...d.data() }));
      }
    } catch (e) {
      console.error(e);
    }

    return Array.from(results.values()).toSorted((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  },

  async getExamFormById(id: string): Promise<DocumentFields | null> {
    if (!this.db || !id) return null;
    try {
      const doc = await this.db.collection('examForms').doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  },

  async checkStudentEligibility(studentId: string, examId: string, studentEmail: string | null = null) {
    const submissions = await this.getStudentExamForms(studentId, studentEmail);
    const existing = submissions.find(s => s.examId === examId && s.status !== 'REJECTED' && s.status !== 'NOT_SUBMITTED');
    return !existing;
  },

  async createExamForm(data: ExamFormInput) {
    const user = (typeof authService !== 'undefined' && authService.getCurrentUser)
      ? authService.getCurrentUser()
      : null;

    if (!Validation.isRequired(data.studentId)) throw new Error("Student ID is required.");
    if (!Validation.isRequired(data.examId)) throw new Error("Exam selection is required.");
    if (!data.selectedSubjectIds || data.selectedSubjectIds.length === 0) {
      throw new Error("At least one eligible subject must be selected.");
    }

    const periods = await this.getExamPeriods();
    const examPeriod = periods.find(p => p.id === data.examId);
    if (!examPeriod) throw new Error("Exam period not found.");
    if (examPeriod.status !== 'OPEN') {
      throw new Error("Examination form is not currently open for applications.");
    }
    if (this.isExamPeriodExpired(examPeriod)) {
      throw new Error("Form Expired: The application deadline has passed (Asia/Kolkata).");
    }

    const studentEmail = String(
      data.studentEmail ||
      (String(data.studentId).includes('@') ? data.studentId : (user && user.email) || '')
    ).toLowerCase().trim();

    const year = new Date().getFullYear();
    const randomSuffix = `${Date.now().toString(36).toUpperCase().slice(-4)}${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const appNum = `EXF-${year}-${randomSuffix}`;
    const nowDate = new Date().toISOString().split('T')[0];

    const newForm = {
      applicationNumber: appNum,
      studentId: data.studentId,
      studentEmail: studentEmail,
      examId: data.examId,
      semester: Number(examPeriod.semester),
      academicYear: examPeriod.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025–26',
      selectedSubjectIds: data.selectedSubjectIds,
      status: 'NOT_SUBMITTED',
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      adminComment: null,
      createdAt: nowDate,
      updatedAt: nowDate
    };

    const docRef = await this.db!.collection('examForms').add(newForm);
    return { id: docRef.id, ...newForm };
  },

  async submitExamForm(id: string, frontendPayload: DocumentFields | null = null) {
    const form = await this.getExamFormById(id);
    if (!form) throw new Error("Examination form not found.");
    if (form.status !== 'NOT_SUBMITTED') throw new Error("Form is already submitted or reviewed.");

    let examPeriod: DocumentFields | null = null;
    try {
      if (form.examId && this.db) {
        const periodDoc = await this.db.collection('examPeriods').doc(form.examId).get();
        if (periodDoc.exists) examPeriod = { id: periodDoc.id, ...periodDoc.data() };
      }
    } catch (_) {}

    if (!examPeriod || examPeriod.status !== 'OPEN' || this.isExamPeriodExpired(examPeriod)) {
      throw new Error("Form Expired: Applications cannot be submitted after the deadline (Asia/Kolkata).");
    }

    let student: DocumentFields | null = null;
    const lookupEmail = String(form.studentEmail || (String(form.studentId || '').includes('@') ? form.studentId : '')).toLowerCase().trim();
    try {
      if (lookupEmail) {
        const authDoc = await this.db!.collection('authorizedUsers').doc(lookupEmail).get();
        if (authDoc.exists) student = { id: authDoc.id, ...authDoc.data() };
      }
      if (!student && form.studentId) {
        const stuDoc = await this.db!.collection('students').doc(form.studentId).get();
        if (stuDoc.exists) student = { id: stuDoc.id, ...stuDoc.data() };
      }
    } catch (_) {}

    let manualReviewReason = null;
    let newStatus = 'SUBMITTED';

    if (!student) {
      newStatus = 'MANUAL_REVIEW_REQUIRED';
      manualReviewReason = "Student record could not be verified automatically.";
    } else if (frontendPayload) {
      const dbReg = (student.registrationNumber || student.registrationNo || student.rollNo || student.rollNumber || '').toLowerCase().trim();
      const payloadReg = (frontendPayload.registrationNumber || '').toLowerCase().trim();
      const dbName = (student.name || '').toLowerCase().trim();
      const payloadName = (frontendPayload.name || '').toLowerCase().trim();

      if (payloadReg && dbReg && payloadReg !== dbReg) {
        newStatus = 'MANUAL_REVIEW_REQUIRED';
        manualReviewReason = "Registration number mismatch.";
      } else if (payloadName && dbName && payloadName !== dbName) {
        newStatus = 'MANUAL_REVIEW_REQUIRED';
        manualReviewReason = "Student identity mismatch.";
      }
    }

    const nowDate = new Date().toISOString().split('T')[0];
    const updates = {
      status: newStatus,
      isAutoApproved: false,
      adminComment: manualReviewReason || "Submitted. Pending administrator review & fee/hall ticket verification.",
      submittedAt: nowDate,
      updatedAt: nowDate
    };

    await this.db!.collection('examForms').doc(id).update(updates);
    return { id, ...form, ...updates };
  },

  async approveExamForm(id: string, actorUser: Actor | null = null) {
    const user = actorUser && actorUser.role ? actorUser : (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    if (!user || user.role !== 'ADMIN') {
      throw new Error("Access Denied: Only Administrators can approve exam forms.");
    }

    const form = await this.getExamFormById(id);
    if (!form) throw new Error("Form not found.");

    const nowDate = new Date().toISOString().split('T')[0];
    const updates = {
      status: 'APPROVED',
      isAutoApproved: false,
      reviewedAt: nowDate,
      reviewedBy: user.email || user.uid || 'ADMIN',
      adminComment: "Exam application approved. Hall ticket eligibility governed by fee payment or explicit admin approval.",
      updatedAt: nowDate
    };

    await this.db!.collection('examForms').doc(id).update(updates);

    if (window.hallTicketService && window.hallTicketService.generateHallTicket) {
      await window.hallTicketService.generateHallTicket(form.studentEmail || form.studentId, form.examId, id, user);
    }

    return { id, ...form, ...updates };
  },

  async rejectExamForm(id: string, comment: string, actorUser: Actor | null = null) {
    const user = actorUser && actorUser.role ? actorUser : (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    if (!user || user.role !== 'ADMIN') {
      throw new Error("Access Denied: Only Administrators can reject exam forms.");
    }
    if (!comment || comment.trim() === '') {
      throw new Error("Rejection reason / admin remark is mandatory.");
    }
    const form = await this.getExamFormById(id);
    if (!form) throw new Error("Form not found.");

    const nowDate = new Date().toISOString().split('T')[0];
    const updates = {
      status: 'REJECTED',
      reviewedAt: nowDate,
      reviewedBy: user.email || user.uid || 'ADMIN',
      adminComment: comment.trim(),
      updatedAt: nowDate
    };

    await this.db!.collection('examForms').doc(id).update(updates);
    return { id, ...form, ...updates };
  },

  async searchExamForms({ examId, semester, status, departmentId, query }: DocumentFields) {
    let list = await this.getAllSubmissions();
    if (!this.db) return list;

    let students: DocumentFields[] = [];
    try {
      const sSnap = await this.db.collection('authorizedUsers').where('role', '==', 'STUDENT').limit(250).get();
      students = sSnap.docs.map((d): DocumentFields => ({ id: d.id, email: d.id, ...d.data() }));
    } catch (_) {}

    if (examId && examId !== 'ALL') {
      list = list.filter(f => f.examId === examId);
    }
    if (semester && semester !== 'ALL') {
      list = list.filter(f => Number(f.semester) === Number(semester));
    }
    if (status && status !== 'ALL') {
      list = list.filter(f => f.status === status);
    }
    if (departmentId && departmentId !== 'ALL') {
      list = list.filter(f => {
        const student = students.find(s => s.id === f.studentId || s.email === f.studentEmail || s.id === f.studentEmail);
        return student && (student.departmentId === departmentId || student.department === departmentId);
      });
    }

    if (query && query.trim() !== '') {
      const q = query.toLowerCase().trim();
      list = list.filter(f => {
        const student = students.find(s => s.id === f.studentId || s.email === f.studentEmail || s.id === f.studentEmail);
        const nameMatch = student && student.name && student.name.toLowerCase().includes(q);
        const roll = student ? (student.rollNo || student.rollNumber || '') : '';
        const rollMatch = roll.toLowerCase().includes(q);
        const appMatch = (f.applicationNumber || '').toLowerCase().includes(q);
        const emailMatch = (f.studentEmail || f.studentId || '').toLowerCase().includes(q);
        return nameMatch || rollMatch || appMatch || emailMatch;
      });
    }

    return list;
  },

  async createExamPeriod(data: ExamPeriodInput) {
    if (!Validation.isRequired(data.name)) throw new Error("Exam Name is required.");
    if (!Validation.isRequired(data.startDate)) throw new Error("Start Date is required.");
    if (!Validation.isRequired(data.endDate)) throw new Error("End Date is required.");
    if (String(data.endDate).trim() < String(data.startDate).trim()) {
      throw new Error("End Date cannot be earlier than Start Date.");
    }

    const nowDate = this.getCurrentIstDateString();
    const cutoffMs = this.getDeadlineCutoffMs(data.endDate);
    const newPeriod = {
      name: data.name.trim(),
      academicYear: data.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || "2025–26",
      semester: Number(data.semester || 2),
      startDate: data.startDate,
      endDate: data.endDate,
      deadlineEpochMs: Number.isFinite(cutoffMs) ? cutoffMs : null,
      deadlineTimezone: this.TIMEZONE,
      status: data.status || 'OPEN',
      createdAt: nowDate,
      updatedAt: nowDate
    };

    const docRef = await this.db!.collection('examPeriods').add(newPeriod);

    // Event #2: Exam form released
    if (newPeriod.status === 'OPEN' && window.notificationService && window.notificationService.createDeterministicNotification) {
      window.notificationService.createDeterministicNotification(`exam-form-open-${docRef.id}`, {
        title: 'Examination Form Released',
        message: `${newPeriod.name} (Semester ${newPeriod.semester}) examination form is open until ${newPeriod.endDate}.`,
        recipientId: 'ALL',
        recipientRole: 'STUDENT',
        type: 'INFO',
        priority: 'HIGH',
        category: 'EXAM_FORM_RELEASED',
        relatedModule: 'exam-form'
      }).catch(() => {});
    }

    return { id: docRef.id, ...newPeriod };
  },

  async closeExamPeriod(id: string) {
    await this.db!.collection('examPeriods').doc(id).update({
      status: 'CLOSED',
      updatedAt: new Date().toISOString().split('T')[0]
    });
  }
};

window.ExamFormService = ExamFormService;

