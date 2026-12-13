/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - EXAM FORM SERVICE (FIRESTORE)
   ========================================================================== */

const ExamFormService = {
  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  async getExamPeriods() {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('examPeriods').limit(100).get();
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  async getOpenExamPeriods() {
    const periods = await this.getExamPeriods();
    return periods.filter(p => p.status === 'OPEN' || p.status === 'UPCOMING');
  },

  async getAllSubmissions() {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('examForms').limit(200).get();
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  subscribeSubmissions(onUpdate, viewId = 'exam-form-management') {
    if (!this.db || !window.RealtimeSyncService) return () => {};
    return window.RealtimeSyncService.registerListener(
      'examForms:admin-list',
      ({ onNext, onError }) => this.db.collection('examForms').limit(200).onSnapshot(onNext, onError),
      {
        scope: 'VIEW',
        viewId,
        onData: (snap) => {
          const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          if (typeof onUpdate === 'function') onUpdate(rows);
        },
        onError: () => {}
      }
    );
  },

  async getStudentExamForms(studentId, studentEmail = null) {
    if (!this.db) return [];
    const results = new Map();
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

  async getExamFormById(id) {
    if (!this.db || !id) return null;
    try {
      const doc = await this.db.collection('examForms').doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  },

  async checkStudentEligibility(studentId, examId, studentEmail = null) {
    const submissions = await this.getStudentExamForms(studentId, studentEmail);
    const existing = submissions.find(s => s.examId === examId && s.status !== 'REJECTED' && s.status !== 'NOT_SUBMITTED');
    return !existing;
  },

  async createExamForm(data) {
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

    const docRef = await this.db.collection('examForms').add(newForm);
    return { id: docRef.id, ...newForm };
  },

  async submitExamForm(id, frontendPayload = null) {
    const form = await this.getExamFormById(id);
    if (!form) throw new Error("Examination form not found.");
    if (form.status !== 'NOT_SUBMITTED') throw new Error("Form is already submitted or reviewed.");

    let student = null;
    const lookupEmail = String(form.studentEmail || (String(form.studentId || '').includes('@') ? form.studentId : '')).toLowerCase().trim();
    try {
      if (lookupEmail) {
        const authDoc = await this.db.collection('authorizedUsers').doc(lookupEmail).get();
        if (authDoc.exists) student = { id: authDoc.id, ...authDoc.data() };
      }
      if (!student && form.studentId) {
        const stuDoc = await this.db.collection('students').doc(form.studentId).get();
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

    await this.db.collection('examForms').doc(id).update(updates);
    return { id, ...form, ...updates };
  },

  async approveExamForm(id, actorUser = null) {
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

    await this.db.collection('examForms').doc(id).update(updates);

    if (window.hallTicketService && window.hallTicketService.generateHallTicket) {
      await window.hallTicketService.generateHallTicket(form.studentEmail || form.studentId, form.examId, id, user);
    }

    return { id, ...form, ...updates };
  },

  async rejectExamForm(id, comment, actorUser = null) {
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

    await this.db.collection('examForms').doc(id).update(updates);
    return { id, ...form, ...updates };
  },

  async searchExamForms({ examId, semester, status, departmentId, query }) {
    let list = await this.getAllSubmissions();
    if (!this.db) return list;

    let students = [];
    try {
      const sSnap = await this.db.collection('authorizedUsers').where('role', '==', 'STUDENT').limit(250).get();
      students = sSnap.docs.map(d => ({ id: d.id, email: d.id, ...d.data() }));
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

  async createExamPeriod(data) {
    if (!Validation.isRequired(data.name)) throw new Error("Exam Name is required.");
    if (!Validation.isRequired(data.startDate)) throw new Error("Start Date is required.");
    if (!Validation.isRequired(data.endDate)) throw new Error("End Date is required.");

    const nowDate = new Date().toISOString().split('T')[0];
    const newPeriod = {
      name: data.name.trim(),
      academicYear: data.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || "2025–26",
      semester: Number(data.semester || 2),
      startDate: data.startDate,
      endDate: data.endDate,
      status: data.status || 'OPEN',
      createdAt: nowDate,
      updatedAt: nowDate
    };

    const docRef = await this.db.collection('examPeriods').add(newPeriod);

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

  async closeExamPeriod(id) {
    await this.db.collection('examPeriods').doc(id).update({
      status: 'CLOSED',
      updatedAt: new Date().toISOString().split('T')[0]
    });
  }
};

window.ExamFormService = ExamFormService;
