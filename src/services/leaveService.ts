/* ==========================================================================
   CAMPUSONE — FACULTY LEAVE MANAGEMENT SERVICE (PHASE A + PHASE B)
   - Sequential workflow: Faculty -> Dept HOD (or ALT_HOD) -> Principal OR Dean
     -> Configured Final Processor (ADMIN now; FINANCE_OFFICER in Phase C).
   - Zero hardcoded annual leave quotas, weekly holidays, or medical thresholds.
   - Asia/Kolkata timezone with deduplicated weekly + official holiday exclusion.
   - Atomic concurrency-safe date reservations (leaveDateReservations) and
     idempotent final balance deductions (leaveBalanceLedger).
   - All 6 approved notification categories with generic non-PII push text.
   ========================================================================== */

const LeaveService = {
  TIMEZONE: 'Asia/Kolkata',
  MAX_DOC_SIZE_BYTES: 25 * 1024 * 1024, // 25 MB
  ALLOWED_DOC_TYPES: ['application/pdf', 'image/jpeg', 'image/png'],

  STATUSES: {
    PENDING_HOD_APPROVAL: 'PENDING_HOD_APPROVAL',
    PENDING_PRINCIPAL_DEAN_APPROVAL: 'PENDING_PRINCIPAL_DEAN_APPROVAL',
    PENDING_FINAL_PROCESSING: 'PENDING_FINAL_PROCESSING',
    APPROVED: 'APPROVED',
    REJECTED: 'REJECTED',
    CANCELLED: 'CANCELLED'
  },

  LEAVE_CATEGORIES: [
    { code: 'CL', name: 'Casual Leave' },
    { code: 'SL', name: 'Sick Leave' },
    { code: 'EL', name: 'Earned Leave' },
    { code: 'ML', name: 'Medical Leave' },
    { code: 'MAT', name: 'Maternity Leave' },
    { code: 'PL', name: 'Paternity Leave' },
    { code: 'OD', name: 'On Duty Leave' },
    { code: 'CO', name: 'Compensatory Leave' },
    { code: 'LWP', name: 'Leave Without Pay' },
    { code: 'HD', name: 'Half-Day Leave' },
    { code: 'OL', name: 'Other Leave' }
  ],

  NOTIFICATION_CATEGORIES: [
    'LEAVE_SUBMITTED',
    'LEAVE_FORWARDED_PRINCIPAL_DEAN',
    'LEAVE_FORWARDED_FINAL',
    'LEAVE_APPROVED',
    'LEAVE_REJECTED',
    'LEAVE_CANCELLED'
  ],

  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  _serverTs() {
    return (window.firebase && firebase.firestore && firebase.firestore.FieldValue)
      ? firebase.firestore.FieldValue.serverTimestamp()
      : new Date().toISOString();
  },

  _getActor(actorUser: Actor | null) {
    return actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
  },

  _getUid(user: Actor | null) {
    return user ? String(user.uid || user.id || '').trim() : '';
  },

  _getEmail(user: Actor | null) {
    return user && user.email ? String(user.email).toLowerCase().trim() : '';
  },

  _genId(prefix = 'LV') {
    const yr = new Intl.DateTimeFormat('en-CA', { timeZone: this.TIMEZONE, year: 'numeric' }).format(new Date());
    const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
    return `${prefix}_${yr}_${rand}`;
  },

  getNotificationDocId(category: string, applicationId: string, recipientUid: string) {
    return `leave-${category}-${applicationId}-${recipientUid}`;
  },

  getLedgerDocId(applicationId: string, txType = 'FINAL_DEDUCTION') {
    return `${applicationId}_${txType}`;
  },

  getDateReservationId(facultyUid: string, dateStr: string, slot = 'FULL') {
    return `${String(facultyUid).trim()}_${String(dateStr).trim()}_${String(slot).trim()}`;
  },

  // ============================================================
  // Asia/Kolkata Date & Authoritative Leave Duration Calculation
  // ============================================================

  _parseDateUtcMid(dateStr: string) {
    const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new Error(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
    const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const check = new Date(ms).toISOString().slice(0, 10);
    if (check !== m[0]) throw new Error(`Invalid calendar date "${dateStr}".`);
    return ms;
  },

  _enumerateDates(fromDate: string, toDate: string) {
    const startMs = this._parseDateUtcMid(fromDate);
    const endMs = this._parseDateUtcMid(toDate);
    if (endMs < startMs) {
      throw new Error('To Date cannot be earlier than From Date.');
    }
    const dates = [];
    for (let ms = startMs; ms <= endMs; ms += 86400000) {
      dates.push(new Date(ms).toISOString().slice(0, 10));
    }
    return dates;
  },

  /**
   * Computes exact working/chargeable days in Asia/Kolkata:
   * - Uses Admin-configured weeklyHolidayDays (0=Sun .. 6=Sat) — NEVER hardcoded Sat/Sun!
   * - Uses official active holidays from Firestore/HolidayService.
   * - Deduplicates overlapping weekly & official holidays so overlaps count ONLY ONCE.
   * - Supports FULL_DAY, FIRST_HALF, SECOND_HALF.
   */
  calculateLeaveDuration({ fromDate, toDate, dayMode = 'FULL_DAY', weeklyHolidayDays = [], officialHolidays = [] }: LeaveDates) {
    const validModes = ['FULL_DAY', 'FIRST_HALF', 'SECOND_HALF'];
    if (!validModes.includes(dayMode)) {
      throw new Error(`Invalid dayMode "${dayMode}".`);
    }
    if ((dayMode === 'FIRST_HALF' || dayMode === 'SECOND_HALF') && fromDate !== toDate) {
      throw new Error('Half-day leave must have the same From Date and To Date.');
    }

    const dates = this._enumerateDates(fromDate, toDate);
    const weeklySet = new Set((Array.isArray(weeklyHolidayDays) ? weeklyHolidayDays : []).map(Number));
    const officialSet = new Set(
      (Array.isArray(officialHolidays) ? officialHolidays : [])
        .filter(h => !h.status || h.status === 'ACTIVE')
        .map(h => String(h.date || h).slice(0, 10))
        .filter(Boolean)
    );

    const uniqueExcluded = new Set<string>();
    let excludedWeeklyHolidays = 0;
    let excludedOfficialHolidays = 0;
    const workingDates = [];

    for (const d of dates) {
      const dow = new Date(this._parseDateUtcMid(d)).getUTCDay();
      const isWeekly = weeklySet.has(dow);
      const isOfficial = officialSet.has(d);

      if (isWeekly || isOfficial) {
        if (isWeekly) excludedWeeklyHolidays++;
        if (isOfficial) excludedOfficialHolidays++;
        uniqueExcluded.add(d);
      } else {
        workingDates.push(d);
      }
    }

    const calendarDays = dates.length;
    const excludedTotalUnique = uniqueExcluded.size;
    let chargeableDays = workingDates.length;

    if (dayMode === 'FIRST_HALF' || dayMode === 'SECOND_HALF') {
      chargeableDays = workingDates.length === 1 ? 0.5 : 0;
    }

    return {
      calendarDays,
      excludedWeeklyHolidays,
      excludedOfficialHolidays,
      excludedTotalUnique,
      excludedHolidayDates: Array.from(uniqueExcluded),
      workingDates,
      chargeableDays
    };
  },

  async getOfficialHolidays() {
    if (typeof HolidayService !== 'undefined' && HolidayService.fetchHolidaysFromFirestore) {
      try {
        return await HolidayService.fetchHolidaysFromFirestore();
      } catch (_) {
        return HolidayService.getHolidays ? HolidayService.getHolidays() : [];
      }
    }
    if (!this.db) return [];
    const snap = await this.db.collection('holidays').limit(250).get().catch(() => ({ docs: [] }));
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  // ============================================================
  // Configuration, Policies & Approver Resolution (No Hardcoded Values)
  // ============================================================

  async getWorkflowConfig(): Promise<DocumentFields | null> {
    if (!this.db) return null;
    const doc = await this.db.collection('leaveWorkflowConfig').doc('default').get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },

  async saveWorkflowConfig(config: DocumentFields, actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error('Unauthorized: Only Admin can update leave workflow configuration.');
    }
    const weekly = Array.isArray(config.weeklyHolidayDays)
      ? config.weeklyHolidayDays.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6)
      : [];
    const doc = {
      finalApproverRole: config.finalApproverRole === 'FINANCE_OFFICER' ? 'FINANCE_OFFICER' : 'ADMIN',
      weeklyHolidayDays: Array.from(new Set(weekly)).toSorted((a, b) => a - b),
      timezone: this.TIMEZONE,
      allowNegativeBalanceByDefault: Boolean(config.allowNegativeBalanceByDefault),
      configured: true,
      updatedBy: this._getEmail(user),
      updatedAt: this._serverTs()
    };
    await this.db!.collection('leaveWorkflowConfig').doc('default').set(doc, { merge: true });
    return doc;
  },

  async getLeavePolicies() {
    if (!this.db) return [];
    const snap = await this.db.collection('leavePolicies').limit(50).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  async saveLeavePolicy(policy: DocumentFields, actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error('Unauthorized: Only Admin can manage leave policies.');
    }
    const code = String(policy.code || '').toUpperCase().trim();
    if (!this.LEAVE_CATEGORIES.some(c => c.code === code)) {
      throw new Error(`Invalid leave category code "${code}".`);
    }
    const ref = this.db!.collection('leavePolicies').doc(code);
    const existing = await ref.get();
    const prevVersion = existing.exists ? (Number(existing.data().version) || 1) : 0;

    const doc = {
      code,
      name: String(policy.name || this.LEAVE_CATEGORIES.find(c => c.code === code)!.name).trim(),
      isPaid: Boolean(policy.isPaid),
      annualEntitlement: Math.max(0, Number(policy.annualEntitlement) || 0),
      allowHalfDay: Boolean(policy.allowHalfDay),
      allowNegativeBalance: Boolean(policy.allowNegativeBalance),
      carryForwardEnabled: Boolean(policy.carryForwardEnabled),
      maxCarryForwardDays: Math.max(0, Number(policy.maxCarryForwardDays) || 0),
      resetPeriod: policy.resetPeriod === 'CALENDAR_YEAR' ? 'CALENDAR_YEAR' : 'ACADEMIC_YEAR',
      requireDocument: Boolean(policy.requireDocument),
      requireDocumentAfterDays: Number(policy.requireDocumentAfterDays) > 0 ? Number(policy.requireDocumentAfterDays) : 0,
      maxConsecutiveDays: Number(policy.maxConsecutiveDays) > 0 ? Number(policy.maxConsecutiveDays) : 0,
      effectiveFrom: String(policy.effectiveFrom || new Date().toISOString().slice(0, 10)),
      version: prevVersion + 1,
      status: policy.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
      updatedBy: this._getEmail(user),
      updatedAt: this._serverTs()
    };
    const batch = this.db!.batch();
    batch.set(ref, doc, { merge: true });
    // Archive immutable historical policy version snapshot
    batch.set(ref.collection('versions').doc(`v${doc.version}`), {
      ...doc,
      archivedAt: this._serverTs()
    });
    await batch.commit();
    return doc;
  },

  async getApproverAssignments() {
    if (!this.db) return [];
    const snap = await this.db.collection('leaveApproverAssignments').limit(200).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  async saveApproverAssignment({ facultyUid, facultyEmail, facultyName, type, department, status = 'ACTIVE' }: DocumentFields, actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error('Unauthorized: Only Admin can assign leave approvers.');
    }
    const validTypes = ['HOD', 'ALT_HOD', 'PRINCIPAL', 'DEAN', 'FINAL_PROCESSOR'];
    if (!validTypes.includes(type)) throw new Error(`Invalid approver type "${type}".`);
    if (!facultyUid || !facultyEmail) throw new Error('facultyUid and facultyEmail are required.');

    const assignId = `${String(facultyUid).trim()}_${type}`;
    const doc = {
      facultyUid: String(facultyUid).trim(),
      facultyEmail: String(facultyEmail).toLowerCase().trim(),
      facultyName: String(facultyName || facultyEmail).trim(),
      type,
      department: (type === 'PRINCIPAL' || type === 'DEAN' || type === 'FINAL_PROCESSOR') ? 'ALL' : String(department || '').trim(),
      status: status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      assignedBy: this._getEmail(user),
      updatedAt: this._serverTs()
    };
    await this.db!.collection('leaveApproverAssignments').doc(assignId).set(doc);
    return { id: assignId, ...doc };
  },

  async getMyApproverRoles(actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!this.db || !user) return [];
    const uid = this._getUid(user);
    if (!uid) return [];
    const snap = await this.db.collection('leaveApproverAssignments')
      .where('facultyUid', '==', uid)
      .where('status', '==', 'ACTIVE')
      .get()
      .catch(() => ({ docs: [] }));
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  async resolveApproversForApplicant(applicantUid: string, department: string) {
    const all = await this.getApproverAssignments();
    const active = all.filter(a => a.status === 'ACTIVE');
    const deptHods = active.filter(a => a.type === 'HOD' && a.department === department);
    const altHods = active.filter(a => a.type === 'ALT_HOD' && a.department === department);
    const level2 = active.filter(a => a.type === 'PRINCIPAL' || a.type === 'DEAN');

    const applicantIsHod = deptHods.some(h => h.facultyUid === applicantUid);
    const firstApprover = applicantIsHod
      ? (altHods.find(h => h.facultyUid !== applicantUid) || null)
      : (deptHods.find(h => h.facultyUid !== applicantUid) || null);

    return { applicantIsHod, firstApprover, level2Approvers: level2 };
  },

  validateSupportingDocument(fileMeta: LeaveAttachment | null, policy: DocumentFields, chargeableDays: number) {
    const needsDoc = Boolean(policy && policy.requireDocument) ||
      (policy && Number(policy.requireDocumentAfterDays) > 0 && chargeableDays >= Number(policy.requireDocumentAfterDays));

    if (needsDoc && !fileMeta) {
      throw new Error(`Supporting document is required for ${policy.code} leave under current institutional policy.`);
    }
    if (!fileMeta) return null;

    if (!this.ALLOWED_DOC_TYPES.includes(fileMeta.contentType)) {
      throw new Error('Only PDF, JPG, or PNG supporting documents are allowed.');
    }
    if (Number(fileMeta.sizeBytes) <= 0 || Number(fileMeta.sizeBytes) > this.MAX_DOC_SIZE_BYTES) {
      throw new Error('Supporting document must be between 1 byte and 25 MB.');
    }
    return {
      fileName: String(fileMeta.fileName || 'document').slice(0, 120),
      contentType: fileMeta.contentType,
      sizeBytes: Number(fileMeta.sizeBytes),
      storagePath: fileMeta.storagePath || null,
      confidential: true
    };
  },

  // ============================================================
  // Core Faculty Leave Submission (Atomic Reservations)
  // ============================================================

  async getLeaveBalance(facultyUid: string, periodKey: string | null = null): Promise<BalanceRecord | null> {
    if (!this.db || !facultyUid) return null;
    const pk = window.AcademicYear ? window.AcademicYear.resolve(periodKey, '2026-27') : (periodKey || '2026-27');
    // The read rule checks resource.data.facultyUid, which a missing document lacks.
    const snapshot = await this.db.collection('leaveBalances')
      .where('facultyUid', '==', facultyUid).get();
    const doc = snapshot.docs.find(item => item.id === `${facultyUid}_${pk}`);
    return doc ? { ...doc.data(), id: doc.id } : null;
  },

  _workerUrl() {
    return (window.PAMS_CONFIG && window.PAMS_CONFIG.LEAVE_WORKER_URL)
      ? String(window.PAMS_CONFIG.LEAVE_WORKER_URL).replace(/\/$/, '')
      : null;
  },

  async _callLeaveWorker(path: string, body: DocumentFields) {
    const base = this._workerUrl();
    if (!base) {
      throw new Error('Trusted Leave backend URL is not configured.');
    }
    const rawUser = window.FirebaseService && window.FirebaseService.rawFirebaseUser
      ? window.FirebaseService.rawFirebaseUser
      : (window.firebase && firebase.auth ? firebase.auth().currentUser : null);
    const idToken = rawUser && typeof rawUser.getIdToken === 'function' ? await rawUser.getIdToken() : '';
    if (!idToken) throw new Error('Authentication token unavailable. Please sign in again.');

    let resp;
    try {
      resp = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify(body)
      });
    } catch (_) {
      throw new Error(`Trusted Leave backend (${base}) is unavailable. No direct client write was attempted.`);
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || `Leave backend rejected request (HTTP ${resp.status}).`);
    }
    return data;
  },

  async submitLeaveApplication(payload: LeaveRequest, actorUser: Actor | null = null) {
    if (this._workerUrl()) {
      return this._callLeaveWorker('/api/leave/submit', {
        leaveType: payload.leaveType,
        fromDate: payload.fromDate,
        toDate: payload.toDate,
        dayMode: payload.dayMode || 'FULL_DAY',
        reason: payload.reason,
        periodKey: window.AcademicYear ? window.AcademicYear.resolve(payload.periodKey, '2026-27') : (payload.periodKey || '2026-27')
      });
    }
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'FACULTY') {
      throw new Error('Only authenticated faculty members can apply for leave.');
    }
    if (!this.db) throw new Error('Firestore is not initialized.');

    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const department = String(payload.department || user.department || '').trim();
    const leaveType = String(payload.leaveType || '').toUpperCase().trim();
    const dayMode = payload.dayMode || 'FULL_DAY';
    const reason = String(payload.reason || '').trim();

    if (!department) throw new Error('Authoritative department is required.');
    if (!reason || reason.length < 3) throw new Error('Please provide a valid reason for leave.');

    // Mandatory institutional config guard (zero guessed quotas or silent bypasses)
    const config = await this.getWorkflowConfig();
    if (!config || !Array.isArray(config.weeklyHolidayDays)) {
      throw new Error('Configuration required: Admin must configure institutional working days before submitting leave.');
    }

    const policyDoc = await this.db.collection('leavePolicies').doc(leaveType).get();
    if (!policyDoc.exists || policyDoc.data().status !== 'ACTIVE') {
      throw new Error(`Configuration required: Leave policy for "${leaveType}" is not configured or inactive.`);
    }
    const policy = policyDoc.data();

    if ((dayMode === 'FIRST_HALF' || dayMode === 'SECOND_HALF') && !policy.allowHalfDay) {
      throw new Error(`Half-day leave is not enabled for ${policy.name} (${policy.code}).`);
    }

    const officialHolidays = await this.getOfficialHolidays();
    const duration = this.calculateLeaveDuration({
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      dayMode,
      weeklyHolidayDays: config.weeklyHolidayDays,
      officialHolidays
    });

    if (duration.chargeableDays <= 0) {
      throw new Error('Selected date range contains only holidays; zero chargeable working days.');
    }
    if (Number(policy.maxConsecutiveDays) > 0 && duration.chargeableDays > Number(policy.maxConsecutiveDays)) {
      throw new Error(`Requested duration (${duration.chargeableDays} days) exceeds maximum consecutive limit (${policy.maxConsecutiveDays} days) for ${policy.code}.`);
    }

    const docMeta = this.validateSupportingDocument(payload.supportingDocument || null, policy, duration.chargeableDays);

    // Check balance (unless LWP / unpaid or policy explicitly permits negative balance)
    const periodKey = window.AcademicYear ? window.AcademicYear.resolve(payload.periodKey, '2026-27') : (payload.periodKey || '2026-27');
    if (policy.isPaid) {
      const balanceDoc = await this.getLeaveBalance(uid, periodKey);
      const catBal = balanceDoc && balanceDoc.categories ? balanceDoc.categories[leaveType] : null;
      const available = catBal ? Number(catBal.remaining) : 0;
      if (!policy.allowNegativeBalance && available < duration.chargeableDays) {
        throw new Error(`Insufficient ${leaveType} balance: available ${available} day(s), requested ${duration.chargeableDays} day(s).`);
      }
    }

    // Resolve assigned HOD / alternate HOD (blocks if missing — never bypasses stage!)
    const { applicantIsHod, firstApprover } = await this.resolveApproversForApplicant(uid, department);
    if (!firstApprover) {
      throw new Error(
        applicantIsHod
          ? `Configuration blocker: No active alternate HOD is assigned for ${department}. Self-approval is not permitted.`
          : `Configuration blocker: No active HOD is assigned for ${department}.`
      );
    }

    const appId = payload.applicationId || this._genId('LV');
    const slot = dayMode === 'FIRST_HALF' ? 'FIRST_HALF' : (dayMode === 'SECOND_HALF' ? 'SECOND_HALF' : 'FULL');
    const reservationRefs = duration.workingDates.map(d =>
      this.db!.collection('leaveDateReservations').doc(this.getDateReservationId(uid, d, slot))
    );
    const appRef = this.db!.collection('leaveApplications').doc(appId);
    const histRef = appRef.collection('approvalHistory').doc();

    const appDoc = {
      applicationId: appId,
      applicantUid: uid,
      applicantEmail: email,
      applicantName: String(user.name || email),
      employeeId: String(user.employeeId || user.id || ''),
      department,
      assignedHodUid: firstApprover.facultyUid,
      assignedHodEmail: firstApprover.facultyEmail,
      assignedHodType: firstApprover.type,
      leaveType,
      policyVersion: Number(policy.version) || 1,
      isPaidLeave: Boolean(policy.isPaid),
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      dayMode,
      periodKey,
      calendarDays: duration.calendarDays,
      excludedWeeklyHolidays: duration.excludedWeeklyHolidays,
      excludedOfficialHolidays: duration.excludedOfficialHolidays,
      excludedHolidayDates: duration.excludedHolidayDates,
      chargeableDays: duration.chargeableDays,
      workingDates: duration.workingDates,
      paidDays: policy.isPaid ? duration.chargeableDays : 0,
      unpaidDays: policy.isPaid ? 0 : duration.chargeableDays,
      reason,
      hasSupportingDoc: Boolean(docMeta),
      status: this.STATUSES.PENDING_HOD_APPROVAL,
      finalApproverRole: 'ADMIN',
      balanceDeducted: false,
      submittedAt: this._serverTs(),
      updatedAt: this._serverTs()
    };

    // Atomic transaction: verify zero overlapping date reservations (incl. FULL vs HALF slots)
    await this.db!.runTransaction(async (tx) => {
      for (let i = 0; i < duration.workingDates.length; i++) {
        const d = duration.workingDates[i];
        const snap = await tx.get(reservationRefs[i]);
        if (snap.exists) {
          throw new Error(`Overlapping leave application already exists for ${d}.`);
        }
        if (slot === 'FULL') {
          const h1 = await tx.get(this.db!.collection('leaveDateReservations').doc(this.getDateReservationId(uid, d, 'FIRST_HALF')));
          const h2 = await tx.get(this.db!.collection('leaveDateReservations').doc(this.getDateReservationId(uid, d, 'SECOND_HALF')));
          if (h1.exists || h2.exists) {
            throw new Error(`Overlapping half-day leave already exists for ${d}.`);
          }
        } else {
          const full = await tx.get(this.db!.collection('leaveDateReservations').doc(this.getDateReservationId(uid, d, 'FULL')));
          if (full.exists) {
            throw new Error(`Overlapping full-day leave already exists for ${d}.`);
          }
        }
      }

      tx.set(appRef, appDoc);
      for (let i = 0; i < duration.workingDates.length; i++) {
        tx.set(reservationRefs[i], {
          facultyUid: uid,
          department,
          applicationId: appId,
          date: duration.workingDates[i],
          slot
        });
      }
      if (docMeta) {
        tx.set(this.db!.collection('leaveDocuments').doc(appId), {
          ...docMeta,
          applicationId: appId,
          uploadedByUid: uid,
          uploadedAt: this._serverTs()
        });
      }
      tx.set(histRef, {
        actorUid: uid,
        actorEmail: email,
        designation: applicantIsHod ? 'HOD_APPLICANT' : 'FACULTY',
        previousStatus: 'NEW',
        newStatus: this.STATUSES.PENDING_HOD_APPROVAL,
        remarks: 'Leave application submitted.',
        actionAt: this._serverTs()
      });
    });

    await this._emitNotification('LEAVE_SUBMITTED', appId, firstApprover.facultyUid, firstApprover.facultyEmail,
      'New Leave Application Pending HOD Review',
      `A leave application (${leaveType}, ${duration.chargeableDays} day(s)) awaits your review.`);

    return appDoc;
  },

  // ============================================================
  // Atomic Multi-Level Approval Workflow Transitions
  // ============================================================

  async _emitNotification(category: string, applicationId: string, recipientUid: string, recipientEmail: string, title: string, message: string) {
    if (!this.db || !recipientUid) return;
    const notifId = this.getNotificationDocId(category, applicationId, recipientUid);
    const ref = this.db.collection('notifications').doc(notifId);
    const existing = await ref.get().catch(() => null);
    if (existing && existing.exists) return;

    await ref.set({
      id: notifId,
      category,
      applicationId,
      recipientUid,
      recipientEmail: String(recipientEmail || '').toLowerCase(),
      recipientId: recipientUid,
      recipientRole: 'FACULTY',
      title,
      message,
      // Generic non-PII push text (zero medical/reason/salary leakage)
      pushTitle: 'CampusOne Leave Update',
      pushBody: 'CampusOne Leave Update — Sign in to view details.',
      relatedModule: 'leave-management',
      createdAt: new Date().toISOString(),
      isRead: false,
      pushStatus: 'PENDING',
      pushAttempts: 0
    }).catch(() => {});
  },

  async _releaseReservationsForApp(tx: CompatTransaction, appData: DocumentFields) {
    const slot = appData.dayMode === 'FIRST_HALF' ? 'FIRST_HALF' : (appData.dayMode === 'SECOND_HALF' ? 'SECOND_HALF' : 'FULL');
    const dates = Array.isArray(appData.workingDates) ? appData.workingDates : [];
    for (const d of dates) {
      const ref = this.db!.collection('leaveDateReservations').doc(this.getDateReservationId(appData.applicantUid, d, slot));
      tx.delete(ref);
    }
  },

  async cancelApplication(appId: string, remarks = 'Cancelled by applicant', actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const appRef = this.db!.collection('leaveApplications').doc(appId);
    let snapshotData = null as DocumentFields | null;

    await this.db!.runTransaction(async (tx) => {
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error('Leave application not found.');
      const data = snap.data();
      if (data.applicantUid !== uid) throw new Error('Only the applicant can cancel this application.');
      if (data.status !== this.STATUSES.PENDING_HOD_APPROVAL) {
        throw new Error('Application can only be cancelled before HOD approval.');
      }
      snapshotData = data;
      tx.update(appRef, { status: this.STATUSES.CANCELLED, updatedAt: this._serverTs() });
      await this._releaseReservationsForApp(tx, data);
      tx.set(appRef.collection('approvalHistory').doc(), {
        actorUid: uid, actorEmail: email, designation: 'FACULTY',
        previousStatus: data.status, newStatus: this.STATUSES.CANCELLED,
        remarks: String(remarks || 'Cancelled by applicant'), actionAt: this._serverTs()
      });
    });

    await this._emitNotification('LEAVE_CANCELLED', appId, uid, email, 'Leave Application Cancelled', 'Your leave application has been cancelled.');
    if (snapshotData && snapshotData.assignedHodUid) {
      await this._emitNotification('LEAVE_CANCELLED', appId, snapshotData.assignedHodUid, snapshotData.assignedHodEmail,
        'Leave Application Cancelled', 'A pending departmental leave application was cancelled by the applicant.');
    }
  },

  async processHodDecision(appId: string, decision: string, remarks = '', actorUser: Actor | null = null) {
    if (this._workerUrl()) {
      return this._callLeaveWorker('/api/leave/decision', { applicationId: appId, decision, remarks });
    }
    const user = this._getActor(actorUser);
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const isApprove = decision === 'APPROVE';
    if (!isApprove && String(remarks || '').trim().length < 3) {
      throw new Error('Rejection reason (minimum 3 characters) is mandatory.');
    }

    const appRef = this.db!.collection('leaveApplications').doc(appId);
    let appData: DocumentFields | null = null;

    await this.db!.runTransaction(async (tx) => {
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error('Leave application not found.');
      const data = snap.data();
      if (data.status !== this.STATUSES.PENDING_HOD_APPROVAL) {
        throw new Error(`Invalid transition: Application is currently ${data.status}.`);
      }
      if (data.applicantUid === uid) throw new Error('Self-approval is strictly prohibited.');
      appData = data;

      const newStatus = isApprove ? this.STATUSES.PENDING_PRINCIPAL_DEAN_APPROVAL : this.STATUSES.REJECTED;
      const patch: DocumentFields = {
        status: newStatus,
        hodDecisionByUid: uid,
        hodDecisionByEmail: email,
        hodRemarks: String(remarks || '').trim(),
        updatedAt: this._serverTs()
      };
      if (!isApprove) {
        patch.rejectionReason = String(remarks).trim();
        await this._releaseReservationsForApp(tx, data);
      }

      tx.update(appRef, patch);
      tx.set(appRef.collection('approvalHistory').doc(), {
        actorUid: uid, actorEmail: email, designation: 'HOD',
        previousStatus: data.status, newStatus,
        remarks: String(remarks || '').trim(), actionAt: this._serverTs()
      });
    });

    if (isApprove) {
      const { level2Approvers } = await this.resolveApproversForApplicant(appData!.applicantUid, appData!.department);
      for (const a of level2Approvers) {
        await this._emitNotification('LEAVE_FORWARDED_PRINCIPAL_DEAN', appId, a.facultyUid, a.facultyEmail,
          'Leave Forwarded for Principal/Dean Approval', 'A HOD-approved leave application awaits Principal or Dean review.');
      }
      await this._emitNotification('LEAVE_FORWARDED_PRINCIPAL_DEAN', appId, appData!.applicantUid, appData!.applicantEmail,
        'Leave Approved by HOD', 'Your leave application was approved by HOD and forwarded to Principal/Dean.');
    } else {
      await this._emitNotification('LEAVE_REJECTED', appId, appData!.applicantUid, appData!.applicantEmail,
        'Leave Application Rejected', 'Your leave application was rejected at HOD review. Sign in to view remarks.');
    }
  },

  async processLevel2Decision(appId: string, decision: string, remarks = '', designation = 'PRINCIPAL', actorUser: Actor | null = null) {
    if (this._workerUrl()) {
      return this._callLeaveWorker('/api/leave/decision', { applicationId: appId, decision, remarks });
    }
    const user = this._getActor(actorUser);
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const isApprove = decision === 'APPROVE';
    if (!isApprove && String(remarks || '').trim().length < 3) {
      throw new Error('Rejection reason (minimum 3 characters) is mandatory.');
    }

    const appRef = this.db!.collection('leaveApplications').doc(appId);
    let appData: DocumentFields | null = null;

    await this.db!.runTransaction(async (tx) => {
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error('Leave application not found.');
      const data = snap.data();
      if (data.status !== this.STATUSES.PENDING_PRINCIPAL_DEAN_APPROVAL) {
        throw new Error(`Already processed or invalid state: ${data.status}.`);
      }
      if (data.applicantUid === uid) throw new Error('Self-approval is strictly prohibited.');
      appData = data;

      const newStatus = isApprove ? this.STATUSES.PENDING_FINAL_PROCESSING : this.STATUSES.REJECTED;
      const patch: DocumentFields = {
        status: newStatus,
        level2ApproverUid: uid,
        level2ApproverEmail: email,
        level2Designation: designation === 'DEAN' ? 'DEAN' : 'PRINCIPAL',
        level2Remarks: String(remarks || '').trim(),
        updatedAt: this._serverTs()
      };
      if (!isApprove) {
        patch.rejectionReason = String(remarks).trim();
        await this._releaseReservationsForApp(tx, data);
      }

      tx.update(appRef, patch);
      tx.set(appRef.collection('approvalHistory').doc(), {
        actorUid: uid, actorEmail: email, designation: patch.level2Designation,
        previousStatus: data.status, newStatus,
        remarks: String(remarks || '').trim(), actionAt: this._serverTs()
      });
    });

    if (isApprove) {
      await this._emitNotification('LEAVE_FORWARDED_FINAL', appId, appData!.applicantUid, appData!.applicantEmail,
        'Leave Forwarded for Final Processing', 'Your leave application passed Principal/Dean review and awaits final processing.');
    } else {
      await this._emitNotification('LEAVE_REJECTED', appId, appData!.applicantUid, appData!.applicantEmail,
        'Leave Application Rejected', 'Your leave application was rejected at Principal/Dean review. Sign in to view remarks.');
    }
  },

  /**
   * Atomic Final Approval:
   * - Updates leaveApplications -> APPROVED + balanceDeducted: true
   * - Deducts leaveBalances ONCE using deterministic leaveBalanceLedger/{appId}_FINAL_DEDUCTION
   * - Appends immutable approvalHistory entry
   */
  async processFinalDecision(appId: string, decision: string, remarks = '', actorUser: Actor | null = null) {
    if (this._workerUrl()) {
      return this._callLeaveWorker('/api/leave/decision', { applicationId: appId, decision, remarks });
    }
    const user = this._getActor(actorUser);
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const isApprove = decision === 'APPROVE';
    if (!isApprove && String(remarks || '').trim().length < 3) {
      throw new Error('Rejection reason (minimum 3 characters) is mandatory.');
    }

    const appRef = this.db!.collection('leaveApplications').doc(appId);
    const ledgerRef = this.db!.collection('leaveBalanceLedger').doc(this.getLedgerDocId(appId, 'FINAL_DEDUCTION'));
    let appData: DocumentFields | null = null;

    await this.db!.runTransaction(async (tx) => {
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error('Leave application not found.');
      const data = snap.data();
      if (data.status !== this.STATUSES.PENDING_FINAL_PROCESSING) {
        throw new Error(`Invalid transition: Application is currently ${data.status}.`);
      }
      if (data.applicantUid === uid) throw new Error('Self-approval is strictly prohibited.');
      if (isApprove && data.balanceDeducted === true) {
        throw new Error('Duplicate deduction prevented: Leave balance already deducted.');
      }
      appData = data;

      if (!isApprove) {
        tx.update(appRef, {
          status: this.STATUSES.REJECTED,
          rejectionReason: String(remarks).trim(),
          finalRemarks: String(remarks).trim(),
          updatedAt: this._serverTs()
        });
        await this._releaseReservationsForApp(tx, data);
        tx.set(appRef.collection('approvalHistory').doc(), {
          actorUid: uid, actorEmail: email, designation: data.finalApproverRole || 'ADMIN',
          previousStatus: data.status, newStatus: this.STATUSES.REJECTED,
          remarks: String(remarks).trim(), actionAt: this._serverTs()
        });
        return;
      }

      const ledgerSnap = await tx.get(ledgerRef);
      if (ledgerSnap.exists) {
        throw new Error('Duplicate deduction prevented: Ledger entry already exists.');
      }

      const balRef = this.db!.collection('leaveBalances').doc(`${data.applicantUid}_${window.AcademicYear ? window.AcademicYear.resolve(data.periodKey, '2026-27') : (data.periodKey || '2026-27')}`);
      const balSnap = await tx.get(balRef);
      let balanceBefore = 0;
      let balanceAfter = 0;

      if (data.isPaidLeave) {
        if (!balSnap.exists) throw new Error('Leave balance record missing for applicant.');
        const balData = balSnap.data();
        const cats = { ...(balData.categories || {}) };
        const entry = { ...(cats[data.leaveType] || { entitlement: 0, used: 0, pending: 0, remaining: 0 }) };
        balanceBefore = Number(entry.remaining) || 0;
        balanceAfter = Math.round((balanceBefore - Number(data.chargeableDays)) * 100) / 100;
        entry.used = Math.round((Number(entry.used || 0) + Number(data.chargeableDays)) * 100) / 100;
        entry.remaining = balanceAfter;
        cats[data.leaveType] = entry;
        tx.update(balRef, { categories: cats, version: (Number(balData.version) || 1) + 1, updatedAt: this._serverTs() });
      }

      tx.set(ledgerRef, {
        applicationId: appId,
        facultyUid: data.applicantUid,
        leaveType: data.leaveType,
        txType: 'FINAL_DEDUCTION',
        deltaDays: data.isPaidLeave ? -Number(data.chargeableDays) : 0,
        balanceBefore,
        balanceAfter,
        actorUid: uid,
        recordedAt: this._serverTs()
      });

      tx.update(appRef, {
        status: this.STATUSES.APPROVED,
        balanceDeducted: true,
        balanceLedgerId: ledgerRef.id,
        finalRemarks: String(remarks || '').trim(),
        updatedAt: this._serverTs()
      });

      tx.set(appRef.collection('approvalHistory').doc(), {
        actorUid: uid, actorEmail: email, designation: data.finalApproverRole || 'ADMIN',
        previousStatus: data.status, newStatus: this.STATUSES.APPROVED,
        remarks: String(remarks || 'Final approval completed.').trim(), actionAt: this._serverTs()
      });
    });

    await this._emitNotification(
      isApprove ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
      appId,
      appData!.applicantUid,
      appData!.applicantEmail,
      isApprove ? 'Leave Application Approved' : 'Leave Application Rejected',
      isApprove ? 'Your leave application has received final approval.' : 'Your leave application was rejected at final processing.'
    );
  },

  // Controlled, audited reassignment for existing pending applications (Phase C transition)
  async reassignFinalApprover(appId: string, newRole: string, remarks = '', actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error('Unauthorized: Only Admin can reassign final processing authority.');
    }
    if (!['ADMIN', 'FINANCE_OFFICER'].includes(newRole)) {
      throw new Error(`Invalid finalApproverRole "${newRole}".`);
    }
    if (String(remarks || '').trim().length < 3) {
      throw new Error('Reassignment audit reason (minimum 3 characters) is required.');
    }
    const appRef = this.db!.collection('leaveApplications').doc(appId);
    await this.db!.runTransaction(async (tx) => {
      const snap = await tx.get(appRef);
      if (!snap.exists) throw new Error('Application not found.');
      const data = snap.data();
      if (['APPROVED', 'REJECTED', 'CANCELLED'].includes(data.status)) {
        throw new Error('Cannot reassign terminal leave application.');
      }
      const prevRole = data.finalApproverRole || 'ADMIN';
      tx.update(appRef, { finalApproverRole: newRole, updatedAt: this._serverTs() });
      tx.set(appRef.collection('approvalHistory').doc(), {
        actorUid: this._getUid(user),
        actorEmail: this._getEmail(user),
        designation: 'ADMIN',
        previousStatus: data.status,
        newStatus: data.status,
        remarks: `Final approver reassigned from ${prevRole} to ${newRole}: ${remarks.trim()}`,
        actionAt: this._serverTs()
      });
    });
  },

  // ============================================================
  // Future Phase C Accounts Management Integration Contract
  // ============================================================

  buildAccountsHandoffPayload(application: DocumentFields, approvalHistory: DocumentFields[] = []) {
    return {
      facultyUid: application.applicantUid,
      employeeId: application.employeeId || '',
      department: application.department,
      applicationId: application.applicationId || application.id,
      leaveType: application.leaveType,
      fromDate: application.fromDate,
      toDate: application.toDate,
      chargeableDays: application.chargeableDays,
      paidDays: application.paidDays || 0,
      unpaidDays: application.unpaidDays || 0,
      policyVersion: application.policyVersion || 1,
      balanceLedgerId: application.balanceLedgerId || null,
      finalApproverRole: application.finalApproverRole || 'ADMIN',
      approvalHistory
    };
  },

  // ============================================================
  // Admin-Controlled Dry-Run Setup Utility (Zero Guessed Quotas)
  // ============================================================

  async runInitialSetupDryRun({ workingDays = null, categoriesConfigured = [], approversCount = 0 }: {workingDays?: number[] | null; categoriesConfigured?: string[]; approversCount?: number} = {}) {
    const missing = [];
    if (!Array.isArray(workingDays) || workingDays.length === 0) missing.push('Institutional weeklyHolidayDays');
    if (categoriesConfigured.length < this.LEAVE_CATEGORIES.length) {
      missing.push(`Leave policies (${categoriesConfigured.length}/${this.LEAVE_CATEGORIES.length} configured)`);
    }
    if (approversCount === 0) missing.push('HOD / Alternate HOD / Principal or Dean assignments');

    return {
      dryRun: true,
      readyForActivation: missing.length === 0,
      totalCategoriesSupported: this.LEAVE_CATEGORIES.length,
      missingConfiguration: missing
    };
  },

  // ============================================================
  // Scoped Read Queries
  // ============================================================

  async getMyApplications(actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!this.db || !user) return [];
    const uid = this._getUid(user);
    const snap = await this.db.collection('leaveApplications')
      .where('applicantUid', '==', uid)
      .limit(100)
      .get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  },

  async getAllApplicationsForAdmin() {
    if (!this.db) return [];
    const snap = await this.db.collection('leaveApplications').limit(200).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  },

  async getApprovalQueueForUser(actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!this.db || !user) return { hodQueue: [], level2Queue: [], roles: [] };
    const roles = await this.getMyApproverRoles(user);
    const hodDepts = roles.filter(r => r.type === 'HOD' || r.type === 'ALT_HOD').map(r => r.department);
    const isL2 = roles.some(r => r.type === 'PRINCIPAL' || r.type === 'DEAN');

    let hodQueue = [];
    for (const dept of Array.from(new Set(hodDepts))) {
      const snap = await this.db.collection('leaveApplications')
        .where('department', '==', dept)
        .where('status', '==', this.STATUSES.PENDING_HOD_APPROVAL)
        .limit(100)
        .get()
        .catch(() => ({ docs: [] }));
      hodQueue.push(...snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() })));
    }

    let level2Queue: DocumentFields[] = [];
    if (isL2) {
      const snap = await this.db.collection('leaveApplications')
        .where('status', '==', this.STATUSES.PENDING_PRINCIPAL_DEAN_APPROVAL)
        .limit(100)
        .get()
        .catch(() => ({ docs: [] }));
      level2Queue = snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
    }

    return { hodQueue, level2Queue, roles };
  }
};

window.LeaveService = LeaveService;

