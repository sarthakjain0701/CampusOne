/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - HALL TICKET SERVICE (FIRESTORE)
   Authoritative Eligibility Policy:
   - feePaid === true OR adminApproved === true -> UNLOCKED
   - feePaid !== true && adminApproved !== true -> LOCKED
   - Requires ticket.status in ['PUBLISHED', 'AVAILABLE'] to release to student.
   - Splits preview-safe metadata (hallTickets) from protected schedules
     (hallTicketSchedules) so Firestore rules block locked/unpublished reads.
   ========================================================================== */

const hallTicketService = {
  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  isEligible(ticket: DocumentFields) {
    return Boolean(ticket && (ticket.feePaid === true || ticket.adminApproved === true));
  },

  isPublished(ticket: DocumentFields) {
    return Boolean(ticket && (ticket.status === 'PUBLISHED' || ticket.status === 'AVAILABLE'));
  },

  buildTicketId(examId: string, studentEmailOrId: string) {
    const cleanExam = String(examId || 'EXAM').trim().replace(/[^\w.-]/g, '_');
    const cleanStu = String(studentEmailOrId || 'STU').toLowerCase().trim().replace(/[^a-z0-9@._-]/g, '_');
    return `${cleanExam}__${cleanStu}`;
  },

  _requireAdmin(actorUser: Actor | null = null) {
    const user = actorUser && actorUser.role
      ? actorUser
      : (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    if (!user || user.role !== 'ADMIN') {
      throw new Error('Access Denied: Only Administrators can modify hall ticket eligibility or publication status.');
    }
    return user;
  },

  /**
   * Resolves all published/unlocked/locked hall tickets belonging to the authenticated student.
   * NEVER fetches hallTicketSchedules when the ticket is locked or unpublished.
   */
  async getStudentHallTickets(user: Actor) {
    if (!this.db || !user) return [];
    const email = String(user.email || '').toLowerCase().trim();
    const uid = String(user.uid || user.id || '').trim();
    const ticketMap = new Map<string, DocumentFields & { id: string }>();

    try {
      if (email) {
        const snapByEmail = await this.db.collection('hallTickets')
          .where('studentEmail', '==', email)
          .limit(30)
          .get();
        snapByEmail.docs.forEach(d => ticketMap.set(d.id, { id: d.id, ...d.data() }));

        const snapByIdEmail = await this.db.collection('hallTickets')
          .where('studentId', '==', email)
          .limit(30)
          .get();
        snapByIdEmail.docs.forEach(d => ticketMap.set(d.id, { id: d.id, ...d.data() }));
      }
      if (uid && uid !== email) {
        const snapByUid = await this.db.collection('hallTickets')
          .where('studentId', '==', uid)
          .limit(30)
          .get();
        snapByUid.docs.forEach(d => ticketMap.set(d.id, { id: d.id, ...d.data() }));
      }
    } catch (err) {
      console.error('[HallTicketService] Failed to query student hallTickets:', err);
      throw err;
    }

    const tickets = Array.from(ticketMap.values()).toSorted((a, b) =>
      Number(b.semester || 0) - Number(a.semester || 0)
    );

    // Fetch protected schedule doc ONLY for published + eligible tickets
    const hydrated = await Promise.all(tickets.map(async (ticket) => {
      const published = this.isPublished(ticket);
      const eligible = this.isEligible(ticket);
      let schedule = null;
      if (published && eligible) {
        try {
          const schedDoc = await this.db!.collection('hallTicketSchedules').doc(ticket.id).get();
          if (schedDoc.exists) {
            schedule = schedDoc.data();
          }
        } catch (schedErr) {
          console.warn(`[HallTicketService] Protected schedule read blocked/unavailable for ${ticket.id}:`, (schedErr as ServiceFailure).code || (schedErr as ServiceFailure).message);
        }
      }
      return {
        ...ticket,
        _isPublished: published,
        _isEligible: eligible,
        schedule
      };
    }));

    return hydrated;
  },

  /**
   * Backward-compatible single-ticket helper returning the most recent ticket for authenticated student.
   */
  async getHallTicket(studentEmailOrId: string) {
    if (!this.db || !studentEmailOrId) return null;
    const currentUser = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    if (currentUser && currentUser.role === 'STUDENT') {
      const list = await this.getStudentHallTickets(currentUser);
      return list[0] || null;
    }
    const clean = String(studentEmailOrId).trim();
    const byId = await this.db.collection('hallTickets').where('studentId', '==', clean).limit(10).get();
    if (!byId.empty) {
      const doc = byId.docs[0];
      return { id: doc.id, ...doc.data() };
    }
    const byEmail = await this.db.collection('hallTickets').where('studentEmail', '==', clean.toLowerCase()).limit(10).get();
    if (!byEmail.empty) {
      const doc = byEmail.docs[0];
      return { id: doc.id, ...doc.data() };
    }
    return null;
  },

  /**
   * Real-time scoped listener for Student Hall Ticket view.
   */
  subscribeStudentHallTickets(user: Actor, onUpdate: RowListener, viewId = 'hall-ticket') {
    if (!this.db || !user || !window.RealtimeSyncService) return () => {};
    const email = String(user.email || '').toLowerCase().trim();
    if (!email) return () => {};

    return window.RealtimeSyncService.registerListener(
      `hallTickets:student:${email}`,
      ({ onNext, onError }) => this.db!.collection('hallTickets')
        .where('studentEmail', '==', email)
        .limit(30)
        .onSnapshot(onNext, onError),
      {
        scope: 'VIEW',
        viewId,
        onData: async () => {
          try {
            const hydrated = await this.getStudentHallTickets(user);
            if (typeof onUpdate === 'function') onUpdate(hydrated);
          } catch (_) {}
        },
        onError: () => {}
      }
    );
  },

  /**
   * Admin list of all hall tickets for Exam Form Management.
   */
  async getAllHallTickets() {
    if (!this.db) return [];
    const snap = await this.db.collection('hallTickets').limit(200).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  subscribeAllHallTickets(onUpdate: RowListener, viewId = 'exam-form-management') {
    if (!this.db || !window.RealtimeSyncService) return () => {};
    return window.RealtimeSyncService.registerListener(
      'hallTickets:admin-list',
      ({ onNext, onError }) => this.db!.collection('hallTickets').limit(200).onSnapshot(onNext, onError),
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

  /**
   * Creates or updates the paired documents:
   * 1) hallTickets/{ticketId} (preview-safe + eligibility flags)
   * 2) hallTicketSchedules/{ticketId} (protected subjects, codes, dates, timings)
   */
  async ensureHallTicketPair(examForm: DocumentFields, student: DocumentFields | null = null, examPeriod: DocumentFields | null = null, subjectsList: DocumentFields[] = [], actorUser: Actor | null = null, options: DocumentFields = {}) {
    const admin = this._requireAdmin(actorUser);
    if (!this.db || !examForm) throw new Error('Exam form record and Firestore database are required.');

    const studentEmail = String(
      examForm.studentEmail ||
      (student && student.email) ||
      (String(examForm.studentId || '').includes('@') ? examForm.studentId : '')
    ).toLowerCase().trim();

    if (!studentEmail && !examForm.studentId) {
      throw new Error('Student identity missing on exam form.');
    }

    const ticketId = this.buildTicketId(examForm.examId, studentEmail || examForm.studentId);
    const htRef = this.db.collection('hallTickets').doc(ticketId);
    const schedRef = this.db.collection('hallTicketSchedules').doc(ticketId);

    const existingSnap = await htRef.get();
    const existing = existingSnap.exists ? existingSnap.data() : {};

    let resolvedStudent = student;
    if (!resolvedStudent && studentEmail) {
      try {
        const sDoc = await this.db.collection('authorizedUsers').doc(studentEmail).get();
        if (sDoc.exists) resolvedStudent = { id: sDoc.id, ...sDoc.data() };
      } catch (_) {}
    }

    let resolvedPeriod = examPeriod;
    if (!resolvedPeriod && examForm.examId) {
      try {
        const pDoc = await this.db.collection('examPeriods').doc(examForm.examId).get();
        if (pDoc.exists) resolvedPeriod = { id: pDoc.id, ...pDoc.data() };
      } catch (_) {}
    }

    let resolvedSubjects = Array.isArray(subjectsList) && subjectsList.length > 0 ? subjectsList : [];
    if (resolvedSubjects.length === 0) {
      try {
        const subSnap = await this.db.collection('subjects').limit(200).get();
        resolvedSubjects = subSnap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
      } catch (_) {}
    }

    const selectedIds = Array.isArray(examForm.selectedSubjectIds) ? examForm.selectedSubjectIds : [];
    const selectedSubjects = resolvedSubjects.filter(s => selectedIds.includes(s.id)).map(s => ({
      id: s.id,
      code: s.code || '',
      name: s.name || s.id,
      type: s.type || 'Theory',
      isLab: Boolean(s.isLab || String(s.type || '').toLowerCase().includes('lab') || String(s.type || '').toLowerCase().includes('practical')),
      date: s.date || (resolvedPeriod && resolvedPeriod.startDate) || 'TBA',
      time: s.time || (resolvedPeriod && resolvedPeriod.startTime ? `${resolvedPeriod.startTime}${resolvedPeriod.endTime ? ' – ' + resolvedPeriod.endTime : ''}` : '10:00 AM – 01:00 PM')
    }));

    const regNo = (resolvedStudent && (resolvedStudent.registrationNumber || resolvedStudent.registrationNo || resolvedStudent.enrollmentNumber)) || '—';
    const rollNo = (resolvedStudent && (resolvedStudent.rollNumber || resolvedStudent.rollNo)) || '—';
    const publishFlag = options.publish !== undefined ? Boolean(options.publish) : (existing.status ? this.isPublished(existing) : false);
    const nowIso = new Date().toISOString();

    const htPayload = {
      ticketId,
      studentEmail: studentEmail || existing.studentEmail || '',
      studentId: examForm.studentId || studentEmail || existing.studentId || '',
      studentUid: (resolvedStudent && resolvedStudent.uid) || existing.studentUid || null,
      examId: examForm.examId,
      examFormId: examForm.id || existing.examFormId || null,
      semester: Number(examForm.semester || (resolvedPeriod && resolvedPeriod.semester) || (resolvedStudent && (resolvedStudent.currentSemester || resolvedStudent.semester)) || 1),
      academicYear: examForm.academicYear || (resolvedPeriod && resolvedPeriod.academicYear) || (resolvedStudent && resolvedStudent.academicYear) || '2025–26',
      candidateName: (resolvedStudent && resolvedStudent.name) || existing.candidateName || studentEmail || 'Student',
      rollNumber: rollNo,
      registrationNumber: regNo,
      enrollmentNumber: (resolvedStudent && (resolvedStudent.enrollmentNumber || resolvedStudent.registrationNumber)) || regNo,
      programme: (resolvedStudent && (resolvedStudent.programme || resolvedStudent.course)) || existing.programme || 'B.Tech',
      branch: (resolvedStudent && (resolvedStudent.branch || resolvedStudent.department)) || existing.branch || '—',
      department: (resolvedStudent && resolvedStudent.department) || existing.department || '—',
      section: (resolvedStudent && resolvedStudent.section) || existing.section || '—',
      photoUrl: (resolvedStudent && (resolvedStudent.photoUrl || resolvedStudent.photo)) || existing.photoUrl || null,
      status: publishFlag ? 'PUBLISHED' : 'DRAFT',
      feePaid: existing.feePaid === true,
      adminApproved: existing.adminApproved === true,
      approvedBy: existing.approvedBy || null,
      approvedAt: existing.approvedAt || null,
      feeUpdatedBy: existing.feeUpdatedBy || null,
      feeUpdatedAt: existing.feeUpdatedAt || null,
      eligibilityAuditLog: Array.isArray(existing.eligibilityAuditLog) ? existing.eligibilityAuditLog : [],
      generatedBy: existing.generatedBy || admin.email || admin.uid,
      generatedAt: existing.generatedAt || nowIso,
      updatedAt: nowIso
    };

    const schedPayload = {
      ticketId,
      studentEmail: htPayload.studentEmail,
      studentId: htPayload.studentId,
      examId: htPayload.examId,
      semester: htPayload.semester,
      academicYear: htPayload.academicYear,
      hallTicketNo: (existingSnap.exists && existing.hallTicketNo) || `HT-${new Date().getFullYear()}-${regNo !== '—' ? regNo : rollNo}`,
      examName: (resolvedPeriod && resolvedPeriod.name) || 'End Semester Examination',
      examCenter: (resolvedPeriod && resolvedPeriod.examCenter) || 'Poornima Institute of Engineering & Technology, Jaipur',
      centerCode: (resolvedPeriod && resolvedPeriod.centerCode) || 'PIET-JPR',
      shift: (resolvedPeriod && resolvedPeriod.shift) || 'Morning',
      reportingTime: (resolvedPeriod && resolvedPeriod.reportingTime) || '08:30 AM',
      startDate: (resolvedPeriod && resolvedPeriod.startDate) || null,
      subjects: selectedSubjects,
      updatedAt: nowIso
    };

    const batch = this.db.batch();
    batch.set(htRef, htPayload, { merge: true });
    batch.set(schedRef, schedPayload, { merge: true });
    await batch.commit();

    return { id: ticketId, ...htPayload, schedule: schedPayload };
  },

  async generateHallTicket(studentId: string, examId: string, formId: string, actorUser: Actor | null = null) {
    const admin = this._requireAdmin(actorUser);
    if (!this.db) return null;
    const formDoc = formId ? await this.db.collection('examForms').doc(formId).get() : null;
    const examForm = formDoc && formDoc.exists
      ? { id: formDoc.id, ...formDoc.data() }
      : { id: formId, studentId, studentEmail: String(studentId).includes('@') ? studentId : '', examId, selectedSubjectIds: [] };
    return await this.ensureHallTicketPair(examForm, null, null, [], admin, { publish: false });
  },

  async publishHallTicket(hallTicketId: string, actorUser: Actor | null = null) {
    const admin = this._requireAdmin(actorUser);
    if (!this.db || !hallTicketId) return null;
    const nowIso = new Date().toISOString();
    const ref = this.db.collection('hallTickets').doc(hallTicketId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error('Hall ticket record not found.');
    const existing = snap.data();
    const log = Array.isArray(existing.eligibilityAuditLog) ? [...existing.eligibilityAuditLog] : [];
    log.push({
      action: 'HALL_TICKET_PUBLISHED',
      actorEmail: admin.email || admin.uid,
      actorUid: admin.uid || null,
      timestamp: nowIso
    });
    const updates = {
      status: 'PUBLISHED',
      publishedAt: nowIso,
      publishedBy: admin.email || admin.uid,
      eligibilityAuditLog: log,
      updatedAt: nowIso
    };
    await ref.update(updates);

    // Notify only if already eligible at publication time
    if (this.isEligible({ ...existing, ...updates })) {
      await this._notifyHallTicketUnlocked({ id: hallTicketId, ...existing, ...updates });
    }
    return { id: hallTicketId, ...existing, ...updates };
  },

  /**
   * Toggles Examination Fee Payment status on the authoritative hallTickets doc.
   */
  async setFeePaymentStatus(ticketId: string, feePaid: boolean, actorUser: Actor | null = null, contextForCreate: DocumentFields | null = null) {
    const admin = this._requireAdmin(actorUser);
    if (!this.db) throw new Error('Firestore database unavailable.');

    const ref = this.db.collection('hallTickets').doc(ticketId);
    let snap = await ref.get();
    if (!snap.exists && contextForCreate) {
      await this.ensureHallTicketPair(
        contextForCreate.examForm,
        contextForCreate.student,
        contextForCreate.examPeriod,
        contextForCreate.subjects,
        admin,
        { publish: true }
      );
      snap = await ref.get();
    }
    if (!snap.exists) throw new Error('Hall ticket record not found for eligibility update.');

    const existing = snap.data();
    const wasEligible = this.isEligible(existing);
    const nextFeePaid = Boolean(feePaid);
    const nowIso = new Date().toISOString();
    const log = Array.isArray(existing.eligibilityAuditLog) ? [...existing.eligibilityAuditLog] : [];
    log.push({
      action: nextFeePaid ? 'FEE_PAID' : 'FEE_UNPAID',
      actorEmail: admin.email || admin.uid,
      actorUid: admin.uid || null,
      timestamp: nowIso
    });

    const updates = {
      feePaid: nextFeePaid,
      feeUpdatedBy: admin.email || admin.uid,
      feeUpdatedAt: nowIso,
      eligibilityAuditLog: log,
      updatedAt: nowIso
    };
    await ref.update(updates);

    const updated: DocumentFields = { id: ticketId, ...existing, ...updates };

    // Event #9: Fee status update
    if (window.notificationService && window.notificationService.createDeterministicNotification && updated.studentEmail) {
      const dayKey = nowIso.split('T')[0];
      window.notificationService.createDeterministicNotification(`fee-status-${ticketId}-${nextFeePaid ? 'paid' : 'unpaid'}-${dayKey}`, {
        title: nextFeePaid ? 'Examination Fee Verified' : 'Pending Examination Fee Notice',
        message: nextFeePaid
          ? 'Your examination fee status has been marked as PAID by the administration.'
          : 'Your examination fee status is marked UNPAID. Complete fee payment or contact administration.',
        recipientId: updated.studentEmail,
        recipientEmail: updated.studentEmail,
        recipientRole: 'STUDENT',
        type: nextFeePaid ? 'SUCCESS' : 'WARNING',
        priority: nextFeePaid ? 'MEDIUM' : 'HIGH',
        category: 'FEE_UPDATE',
        relatedModule: 'hall-ticket'
      }).catch(() => {});
    }

    // Event #3: Hall ticket unlocked when published & transitioned !wasEligible -> eligible
    if (!wasEligible && this.isEligible(updated) && this.isPublished(updated)) {
      await this._notifyHallTicketUnlocked(updated);
    }

    return updated;
  },

  /**
   * Grants or revokes Admin Hall Ticket approval on the authoritative hallTickets doc.
   */
  async setAdminApproval(ticketId: string, adminApproved: boolean, remark = '', actorUser: Actor | null = null, contextForCreate: DocumentFields | null = null) {
    const admin = this._requireAdmin(actorUser);
    if (!this.db) throw new Error('Firestore database unavailable.');

    const ref = this.db.collection('hallTickets').doc(ticketId);
    let snap = await ref.get();
    if (!snap.exists && contextForCreate) {
      await this.ensureHallTicketPair(
        contextForCreate.examForm,
        contextForCreate.student,
        contextForCreate.examPeriod,
        contextForCreate.subjects,
        admin,
        { publish: true }
      );
      snap = await ref.get();
    }
    if (!snap.exists) throw new Error('Hall ticket record not found for approval update.');

    const existing = snap.data();
    const wasEligible = this.isEligible(existing);
    const nextApproved = Boolean(adminApproved);
    const nowIso = new Date().toISOString();
    const log = Array.isArray(existing.eligibilityAuditLog) ? [...existing.eligibilityAuditLog] : [];
    log.push({
      action: nextApproved ? 'ADMIN_APPROVED' : 'APPROVAL_REVOKED',
      actorEmail: admin.email || admin.uid,
      actorUid: admin.uid || null,
      timestamp: nowIso,
      remark: remark ? String(remark).trim() : ''
    });

    const updates = {
      adminApproved: nextApproved,
      approvedBy: nextApproved ? (admin.email || admin.uid) : null,
      approvedAt: nextApproved ? nowIso : null,
      revokedBy: !nextApproved ? (admin.email || admin.uid) : null,
      revokedAt: !nextApproved ? nowIso : null,
      eligibilityAuditLog: log,
      updatedAt: nowIso
    };
    await ref.update(updates);

    const updated: DocumentFields = { id: ticketId, ...existing, ...updates };
    if (!wasEligible && this.isEligible(updated) && this.isPublished(updated)) {
      await this._notifyHallTicketUnlocked(updated);
    }
    return updated;
  },

  async _notifyHallTicketUnlocked(ticket: DocumentFields) {
    if (!window.notificationService || !window.notificationService.createDeterministicNotification) return;
    const recipient = ticket.studentEmail || ticket.studentId;
    if (!recipient) return;
    await window.notificationService.createDeterministicNotification(`hall-ticket-unlocked-${ticket.id}`, {
      title: 'Hall Ticket Unlocked',
      message: `Your Semester ${ticket.semester || ''} Examination Hall Ticket is now unlocked and ready for download.`,
      recipientId: recipient,
      recipientEmail: ticket.studentEmail || recipient,
      recipientRole: 'STUDENT',
      type: 'SUCCESS',
      priority: 'HIGH',
      category: 'HALL_TICKET_UNLOCKED',
      relatedModule: 'hall-ticket'
    }).catch(() => {});
  }
};

window.hallTicketService = hallTicketService;

