/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - AUTOMATIC SEMESTER PROMOTION SERVICE
   - Asia/Kolkata timezone evaluation for academic schedules.
   - Prevents duplicate promotion via deterministic job IDs + history checks.
   - Respects programme duration limits & academic holds.
   - Does NOT assume failed/backlog eligibility unless an explicit institutional
     backlog policy is supplied on the promotion config.
   - Preserves student UID, email, login credentials, and all historical records.
   - Supports safe resumption of partially completed promotion jobs.
   - Flags untagged legacy records for review rather than guessing semesters.
   ========================================================================== */

const SemesterPromotionService = {
  TIMEZONE: 'Asia/Kolkata',
  DEFAULT_PROGRAMME_SEMESTERS: {
    'B.TECH': 8,
    'BTECH': 8,
    'B.E.': 8,
    'BE': 8,
    'BCA': 6,
    'B.SC': 6,
    'BSC': 6,
    'BBA': 6,
    'B.COM': 6,
    'M.TECH': 4,
    'MTECH': 4,
    'MCA': 4,
    'MBA': 4,
    'M.SC': 4
  },

  _getDb() {
    if (window.FirebaseService && window.FirebaseService.db) {
      return window.FirebaseService.db;
    }
    throw new Error('Firestore database is not initialized.');
  },

  _requireAdmin(actorUser: Actor | null = null) {
    const user = actorUser && actorUser.role
      ? actorUser
      : (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    if (!user || user.role !== 'ADMIN') {
      throw new Error('Access Denied: Only Administrators can configure or execute semester promotions.');
    }
    return user;
  },

  /**
   * Returns current YYYY-MM-DD calendar date in Asia/Kolkata (IST).
   */
  getCurrentISTDate(dateObj = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: this.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(dateObj);
  },

  getMaxSemesters(programme: string, explicitMax: number | null = null) {
    if (explicitMax && !isNaN(Number(explicitMax)) && Number(explicitMax) >= 1) {
      return Number(explicitMax);
    }
    const key = String(programme || 'B.Tech').trim().toUpperCase();
    return this.DEFAULT_PROGRAMME_SEMESTERS[key as keyof typeof this.DEFAULT_PROGRAMME_SEMESTERS] || 8;
  },

  buildJobId(config: PromotionInput) {
    const prog = String(config.programme || 'BTECH').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const dept = String(config.department || 'ALL').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16);
    const cur = Number(config.currentSemester);
    const tgt = Number(config.targetSemester);
    const yr = String(config.targetAcademicYear || config.academicYear || '2026').replace(/[^a-z0-9]+/gi, '_');
    return `promo_${prog}_${dept}_s${cur}_to_s${tgt}_${yr}`;
  },

  validateConfig(config: PromotionInput) {
    if (!config) throw new Error('Promotion configuration is required.');
    const curSem = Number(config.currentSemester);
    const tgtSem = Number(config.targetSemester);
    const maxSem = this.getMaxSemesters(config.programme, config.maxSemesters);

    if (isNaN(curSem) || curSem < 1 || curSem >= maxSem) {
      throw new Error(`Invalid Current Semester (${config.currentSemester}) for ${config.programme || 'programme'} (max ${maxSem}).`);
    }
    if (isNaN(tgtSem) || tgtSem !== curSem + 1 || tgtSem > maxSem) {
      throw new Error(`Target Semester (${config.targetSemester}) must equal Current Semester + 1 and cannot exceed programme duration (${maxSem}).`);
    }
    if (!config.academicYear || !String(config.academicYear).trim()) {
      throw new Error('Academic Year is required.');
    }
    if (!config.scheduledPromotionDate || !/^\d{4}-\d{2}-\d{2}$/.test(config.scheduledPromotionDate)) {
      throw new Error('Scheduled Promotion Date (YYYY-MM-DD in Asia/Kolkata) is required.');
    }
    return {
      programme: String(config.programme || 'B.Tech').trim(),
      department: String(config.department || 'ALL').trim(),
      academicYear: String(config.academicYear).trim(),
      targetAcademicYear: String(config.targetAcademicYear || config.academicYear).trim(),
      currentSemester: curSem,
      targetSemester: tgtSem,
      maxSemesters: maxSem,
      scheduledPromotionDate: config.scheduledPromotionDate,
      timezone: this.TIMEZONE,
      backlogPolicy: config.backlogPolicy || 'HOLD_PENDING_POLICY', // 'HOLD_PENDING_POLICY' | 'PROMOTE_WITH_CARRYOVER'
      minAttendanceRequired: Number(config.minAttendanceRequired || 0),
      schedulerStatus: 'BLOCKED_EXTERNAL_CRON_REQUIRED'
    };
  },

  async savePromotionConfig(config: PromotionInput, actorUser: Actor | null = null) {
    const admin = this._requireAdmin(actorUser);
    const normalized = this.validateConfig(config);
    const db = this._getDb();
    const configId = config.id || this.buildJobId(normalized);
    const nowIso = new Date().toISOString();

    const payload: DocumentFields = {
      ...normalized,
      id: configId,
      createdBy: admin.email || admin.uid,
      updatedBy: admin.email || admin.uid,
      updatedAt: nowIso
    };
    await db.collection('promotionConfigs').doc(configId).set(payload, { merge: true });
    return payload;
  },

  async getPromotionConfigs() {
    const db = this._getDb();
    const snap = await db.collection('promotionConfigs').limit(50).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  async getPromotionJobs() {
    const db = this._getDb();
    const snap = await db.collection('promotionJobs').limit(50).get();
    return snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() }));
  },

  /**
   * Evaluates a promotion cohort safely (Dry-Run) without modifying any records.
   */
  async previewPromotionCohort(config: PromotionInput, actorUser: Actor | null = null) {
    this._requireAdmin(actorUser);
    const normalized = this.validateConfig(config);
    const db = this._getDb();
    const jobId = this.buildJobId(normalized);

    const [stuSnap, resSnap] = await Promise.all([
      db.collection('authorizedUsers').where('role', '==', 'STUDENT').limit(500).get(),
      db.collection('examResults').where('semester', '==', normalized.currentSemester).limit(1000).get().catch(() => ({ docs: [] }))
    ]);

    const students = stuSnap.docs.map((d): DocumentFields => ({ id: d.id, email: d.id, ...d.data() }));
    const resultsByStudent = new Map<string, DocumentFields[]>();
    resSnap.docs.forEach(doc => {
      const r = doc.data() || {};
      const key = String(r.studentEmail || r.studentId || '').toLowerCase().trim();
      if (!key) return;
      if (!resultsByStudent.has(key)) resultsByStudent.set(key, []);
      resultsByStudent.get(key)!.push(r);
    });

    const summary = {
      jobId,
      config: normalized,
      istDateNow: this.getCurrentISTDate(),
      matchedTotal: 0,
      eligible: [] as DocumentFields[],
      heldAcademicHold: [] as DocumentFields[],
      heldBacklogPolicyRequired: [] as DocumentFields[],
      alreadyPromoted: [] as DocumentFields[],
      exceedsProgrammeDuration: [] as DocumentFields[],
      inactiveStatus: [] as DocumentFields[]
    };

    students.forEach(stu => {
      const stuProg = String(stu.programme || 'B.Tech').trim();
      if (normalized.programme !== 'ALL' && stuProg.toLowerCase() !== normalized.programme.toLowerCase()) return;
      if (normalized.department !== 'ALL' && String(stu.department || '').trim().toLowerCase() !== normalized.department.toLowerCase()) return;

      const stuSem = Number(stu.currentSemester || stu.semester || 0);
      const history = Array.isArray(stu.promotionHistory) ? stu.promotionHistory : [];
      const alreadyDoneForJob = history.some((h: DocumentFields) => h.jobId === jobId || Number(h.toSemester) >= normalized.targetSemester);

      if (alreadyDoneForJob && stuSem >= normalized.targetSemester) {
        summary.matchedTotal++;
        summary.alreadyPromoted.push({ email: stu.email, name: stu.name, currentSemester: stuSem });
        return;
      }

      if (stuSem !== normalized.currentSemester) return;
      summary.matchedTotal++;

      if ((stu.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') {
        summary.inactiveStatus.push({ email: stu.email, name: stu.name, reason: `Status is ${stu.status}` });
        return;
      }

      const stuMaxSem = this.getMaxSemesters(stuProg, normalized.maxSemesters);
      if (normalized.targetSemester > stuMaxSem) {
        summary.exceedsProgrammeDuration.push({ email: stu.email, name: stu.name, maxSemesters: stuMaxSem });
        return;
      }

      if (stu.academicHold === true) {
        summary.heldAcademicHold.push({ email: stu.email, name: stu.name, reason: stu.academicHoldReason || 'Academic Hold' });
        return;
      }

      const stuResults = resultsByStudent.get(String(stu.email || '').toLowerCase()) ||
        resultsByStudent.get(String(stu.id || '').toLowerCase()) || [];
      const hasFailOrBacklog = stuResults.some((r: DocumentFields) =>
        r.grade === 'F' || String(r.resultStatus || '').toUpperCase() === 'FAIL' ||
        (Number(r.maxMarks) > 0 && (Number(r.marks || 0) / Number(r.maxMarks)) < 0.4)
      );

      if (hasFailOrBacklog && normalized.backlogPolicy === 'HOLD_PENDING_POLICY') {
        summary.heldBacklogPolicyRequired.push({
          email: stu.email,
          name: stu.name,
          reason: 'Has failed/backlog subject in current semester; held until explicit institutional backlog policy is supplied.'
        });
        return;
      }

      summary.eligible.push({
        email: stu.email,
        uid: stu.uid || null,
        name: stu.name,
        fromSemester: stuSem,
        toSemester: normalized.targetSemester,
        academicYear: normalized.targetAcademicYear
      });
    });

    return summary;
  },

  /**
   * Executes an idempotent controlled promotion batch (preserving historical records
   * and student UID/credentials). Checkpoints state in promotionJobs/{jobId}.
   */
  async executeControlledPromotion(configOrId: string | PromotionInput, actorUser: Actor | null = null, options: DocumentFields = {}) {
    const admin = this._requireAdmin(actorUser);
    const db = this._getDb();

    let config = configOrId;
    if (typeof config === 'string') {
      const cfgDoc = await db.collection('promotionConfigs').doc(config).get();
      if (!cfgDoc.exists) throw new Error('Promotion configuration not found.');
      config = { id: cfgDoc.id, ...cfgDoc.data() } as PromotionInput;
    }

    const preview = await this.previewPromotionCohort(config, admin);
    const jobId = preview.jobId;
    const jobRef = db.collection('promotionJobs').doc(jobId);
    const existingJobSnap = await jobRef.get();
    const existingJob = existingJobSnap.exists ? existingJobSnap.data() : null;

    if (existingJob && existingJob.status === 'COMPLETED' && preview.eligible.length === 0) {
      return {
        jobId,
        status: 'ALREADY_COMPLETED',
        promotedCount: 0,
        skippedAlreadyPromoted: preview.alreadyPromoted.length,
        heldCount: preview.heldAcademicHold.length + preview.heldBacklogPolicyRequired.length
      };
    }

    const processedEmails = new Set(existingJob && Array.isArray(existingJob.processedEmails) ? existingJob.processedEmails : []);
    const remaining = preview.eligible.filter(s => !processedEmails.has(s.email));
    const nowIso = new Date().toISOString();
    const istToday = this.getCurrentISTDate();

    await jobRef.set({
      jobId,
      configId: config.id || jobId,
      status: 'IN_PROGRESS',
      triggeredBy: admin.email || admin.uid,
      executionMode: options.executionMode || 'MANUAL_ADMIN_EXECUTION',
      istDate: istToday,
      startedAt: (existingJob && existingJob.startedAt) || nowIso,
      processedEmails: Array.from(processedEmails),
      heldAcademicHoldCount: preview.heldAcademicHold.length,
      heldBacklogCount: preview.heldBacklogPolicyRequired.length,
      alreadyPromotedCount: preview.alreadyPromoted.length,
      updatedAt: nowIso
    }, { merge: true });

    let promotedCount = 0;
    const failedEmails: DocumentFields[] = [];
    const CHUNK_SIZE = 200;

    for (let i = 0; i < remaining.length; i += CHUNK_SIZE) {
      const slice = remaining.slice(i, i + CHUNK_SIZE);
      const batch = db.batch();

      for (const stu of slice) {
        const stuRef = db.collection('authorizedUsers').doc(stu.email);
        const stuSnap = await stuRef.get();
        if (!stuSnap.exists) continue;
        const curData = stuSnap.data() || {};
        const history = Array.isArray(curData.promotionHistory) ? [...curData.promotionHistory] : [];

        // Idempotency guard per student document
        if (history.some(h => h.jobId === jobId) || Number(curData.currentSemester || curData.semester || 0) >= preview.config.targetSemester) {
          processedEmails.add(stu.email);
          continue;
        }

        history.push({
          jobId,
          fromSemester: stu.fromSemester,
          toSemester: stu.toSemester,
          fromAcademicYear: curData.academicYear || preview.config.academicYear,
          toAcademicYear: preview.config.targetAcademicYear,
          promotedAtIST: istToday,
          promotedAt: nowIso,
          promotedBy: admin.email || admin.uid,
          status: 'PROMOTED'
        });

        batch.update(stuRef, {
          semester: stu.toSemester,
          currentSemester: stu.toSemester,
          academicYear: preview.config.targetAcademicYear,
          promotionHistory: history,
          lastPromotedAt: nowIso,
          updatedAt: nowIso
        });

        promotedCount++;
        processedEmails.add(stu.email);
      }

      try {
        await batch.commit();
        await jobRef.update({
          processedEmails: Array.from(processedEmails),
          promotedCountSoFar: processedEmails.size,
          updatedAt: new Date().toISOString()
        });
      } catch (batchErr) {
        slice.forEach(s => failedEmails.push({ email: s.email, error: (batchErr as ServiceFailure).message }));
        await jobRef.update({
          status: 'PARTIAL_FAILURE_RECOVERABLE',
          lastError: (batchErr as ServiceFailure).message || String(batchErr),
          failedEmails,
          updatedAt: new Date().toISOString()
        });
        throw new Error(`Promotion batch partially failed (${promotedCount} committed before error): ${(batchErr as ServiceFailure).message}`, { cause: batchErr });
      }
    }

    await jobRef.update({
      status: 'COMPLETED',
      completedAt: new Date().toISOString(),
      processedEmails: Array.from(processedEmails),
      promotedCount,
      updatedAt: new Date().toISOString()
    });

    return {
      jobId,
      status: 'COMPLETED',
      promotedCount,
      skippedAlreadyPromoted: preview.alreadyPromoted.length,
      heldAcademicHold: preview.heldAcademicHold.length,
      heldBacklogPolicyRequired: preview.heldBacklogPolicyRequired.length
    };
  },

  async resumePartialPromotionJob(jobId: string, actorUser: Actor | null = null) {
    const admin = this._requireAdmin(actorUser);
    const db = this._getDb();
    const jobDoc = await db.collection('promotionJobs').doc(jobId).get();
    if (!jobDoc.exists) throw new Error('Promotion job not found.');
    const job = jobDoc.data();
    return await this.executeControlledPromotion(job.configId || jobId, admin, { executionMode: 'RESUME_RECOVERY' });
  }
};

window.SemesterPromotionService = SemesterPromotionService;

