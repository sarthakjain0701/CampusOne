/* ==========================================================================
   CAMPUSONE — QUIZ & AUTOMATED DEADLINE REMINDER SERVICE (REQUIREMENT 5)
   - Strict separation of student-readable `quizzes/{quizId}` and
     protected `quizAnswerKeys/{quizId}` (students NEVER receive answer keys).
   - Authoritative IST (Asia/Kolkata) deadline derived from single `deadlineEpochMs`.
   - Deterministic IDs:
       * quizSubmissions/{quizId}_{uid}
       * notifications/quiz-pub-{quizId}-{uid}
       * notifications/quiz-rem-{quizId}-{uid}-{windowKey}
   - Spark-plan compatible: direct Firestore writes enforce rules-level
     server-time deadline, duplicate prevention, and zero score tampering;
     when PAMS_CONFIG.QUIZ_WORKER_URL is configured, submission + grading
     routes through the trusted Cloudflare Worker.
   ========================================================================== */

const QuizService = {
  TIMEZONE: 'Asia/Kolkata',
  IST_OFFSET_MS: 5.5 * 60 * 60 * 1000,

  REMINDER_WINDOWS: [
    { key: '48h', ms: 48 * 60 * 60 * 1000, message: 'Only 48 hours left! Complete your quiz.' },
    { key: '36h', ms: 36 * 60 * 60 * 1000, message: 'Only 36 hours left!' },
    { key: '24h', ms: 24 * 60 * 60 * 1000, message: 'Only 24 hours left!' },
    { key: '12h', ms: 12 * 60 * 60 * 1000, message: 'Only 12 hours left!' },
    { key: '6h', ms: 6 * 60 * 60 * 1000, message: 'Only 6 hours left!' },
    { key: '2h', ms: 2 * 60 * 60 * 1000, message: 'Only 2 hours left!' },
    { key: '30m', ms: 30 * 60 * 1000, message: 'Only 30 minutes left!' }
  ],

  _serverOffsetMs: 0,
  _serverOffsetSynced: false,

  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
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

  _generateId(prefix = 'QZ') {
    const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()
      : Math.random().toString(36).slice(2, 12).toUpperCase();
    return `${prefix}_${Date.now()}_${rand}`;
  },

  // ============================================================
  // Deterministic IDs
  // ============================================================

  getSubmissionId(quizId: string, uid: string) {
    return `${String(quizId).trim()}_${String(uid).trim()}`;
  },

  getPublishNotificationId(quizId: string, uid: string) {
    return `quiz-pub-${String(quizId).trim()}-${String(uid).trim()}`;
  },

  getReminderNotificationId(quizId: string, uid: string, windowKey: string) {
    return `quiz-rem-${String(quizId).trim()}-${String(uid).trim()}-${String(windowKey).trim()}`;
  },

  // ============================================================
  // Authoritative Time & Asia/Kolkata Deadline Helpers
  // ============================================================

  getAuthoritativeNowMs() {
    return Date.now() + (this._serverOffsetMs || 0);
  },

  async syncServerTime() {
    const workerUrl = window.PAMS_CONFIG && window.PAMS_CONFIG.QUIZ_WORKER_URL;
    if (!workerUrl) return this.getAuthoritativeNowMs();
    try {
      const res = await fetch(`${String(workerUrl).replace(/\/$/, '')}/api/time`, { method: 'GET' });
      if (!res.ok) return this.getAuthoritativeNowMs();
      const data = await res.json();
      if (data && typeof data.serverEpochMs === 'number' && Number.isFinite(data.serverEpochMs)) {
        this._serverOffsetMs = data.serverEpochMs - Date.now();
        this._serverOffsetSynced = true;
      }
    } catch (_) {
      // Non-fatal: Firestore rules and Worker remain authoritative on write.
    }
    return this.getAuthoritativeNowMs();
  },

  parseIstDeadlineToEpochMs(istInput: string | number | undefined) {
    if (typeof istInput === 'number' && Number.isFinite(istInput)) return Math.floor(istInput);
    const raw = String(istInput || '').trim();
    if (!raw) throw new Error('Deadline date and time (IST) are required.');

    // Support ISO strings with explicit timezone offset/Z
    if (/[Zz]|[+-]\d{2}:\d{2}$/.test(raw)) {
      const parsed = Date.parse(raw);
      if (!Number.isFinite(parsed)) throw new Error('Invalid deadline format.');
      return parsed;
    }

    // Parse "YYYY-MM-DDTHH:mm" or "YYYY-MM-DD HH:mm(:ss)?" strictly as Asia/Kolkata (+05:30)
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) {
      throw new Error('Deadline must use YYYY-MM-DDTHH:mm format in Asia/Kolkata (IST).');
    }
    const isoIst = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}+05:30`;
    const ms = Date.parse(isoIst);
    if (!Number.isFinite(ms)) throw new Error('Invalid IST deadline value.');
    return ms;
  },

  buildDeadlineMetadata(istInputOrEpochMs: string | number | undefined) {
    const epochMs = this.parseIstDeadlineToEpochMs(istInputOrEpochMs);
    return {
      deadlineEpochMs: epochMs,
      deadlineUtcIso: new Date(epochMs).toISOString(),
      deadlineIstDisplay: this.formatDeadlineIst(epochMs),
      deadlineIstInput: this.epochToIstInput(epochMs),
      timezone: this.TIMEZONE
    };
  },

  formatDeadlineIst(epochMs: number) {
    if (!Number.isFinite(Number(epochMs))) return 'Not set';
    try {
      const formatted = new Intl.DateTimeFormat('en-IN', {
        timeZone: this.TIMEZONE,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(new Date(Number(epochMs)));
      return `${formatted} IST`;
    } catch (_) {
      return `${new Date(Number(epochMs)).toISOString()} (UTC)`;
    }
  },

  epochToIstInput(epochMs: number) {
    if (!Number.isFinite(Number(epochMs))) return '';
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: this.TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date(Number(epochMs)));
      const map: Record<string,string> = {};
      parts.forEach(p => { map[p.type] = p.value; });
      const hour = map.hour === '24' ? '00' : map.hour;
      return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
    } catch (_) {
      return '';
    }
  },

  isQuizExpired(quiz: DocumentFields, authoritativeNowMs: number | null = null) {
    if (!quiz || !Number.isFinite(Number(quiz.deadlineEpochMs))) return true;
    const now = Number.isFinite(Number(authoritativeNowMs))
      ? Number(authoritativeNowMs)
      : this.getAuthoritativeNowMs();
    return now >= Number(quiz.deadlineEpochMs);
  },

  getTimeRemainingLabel(quiz: DocumentFields, authoritativeNowMs: number | null = null) {
    if (!quiz || !Number.isFinite(Number(quiz.deadlineEpochMs))) return 'Expired';
    const now = Number.isFinite(Number(authoritativeNowMs))
      ? Number(authoritativeNowMs)
      : this.getAuthoritativeNowMs();
    const diff = Number(quiz.deadlineEpochMs) - now;
    if (diff <= 0) return 'QUIZ IS OVER';
    const totalMin = Math.floor(diff / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${mins}m left`;
    return `${Math.max(1, mins)}m left`;
  },

  /**
   * Pure reminder selection logic (shared design with Cloudflare Worker):
   * - Never triggers for unpublished, cancelled, or expired quizzes.
   * - Never triggers windows whose trigger time passed before publishedAtEpochMs.
   * - If multiple windows were missed, returns ONLY the single most urgent window.
   */
  selectDueReminderWindow(quiz: DocumentFields, nowMs = Date.now()) {
    if (!quiz || quiz.status !== 'PUBLISHED') return null;
    const deadlineMs = Number(quiz.deadlineEpochMs);
    if (!Number.isFinite(deadlineMs) || nowMs >= deadlineMs) return null;

    const publishedAtMs = Number(quiz.publishedAtEpochMs || 0);
    const remainingMs = deadlineMs - nowMs;

    // Sort ascending by window ms so the smallest (most urgent) due window wins
    const ascending = [...this.REMINDER_WINDOWS].toSorted((a, b) => a.ms - b.ms);
    for (const win of ascending) {
      const triggerAtMs = deadlineMs - win.ms;
      // Skip outdated windows that had already passed before the quiz was published
      if (publishedAtMs > 0 && triggerAtMs < publishedAtMs) continue;
      if (remainingMs <= win.ms) {
        return win;
      }
    }
    return null;
  },

  // ============================================================
  // Sanitization & Trusted Grading Helper
  // ============================================================

  sanitizeQuestionForStudent(q: QuizQuestionInput, idx = 0) {
    const id = String(q && q.id ? q.id : `q_${idx + 1}`).trim();
    const prompt = String(q && (q.prompt || q.question || q.text) ? (q.prompt || q.question || q.text) : '').trim();
    const type = q && q.type === 'TRUE_FALSE' ? 'TRUE_FALSE' : 'MCQ';
    const options = Array.isArray(q && q.options)
      ? q.options!.map((o: unknown) => String(o || '').trim())
      : (type === 'TRUE_FALSE' ? ['True', 'False'] : []);
    const marks = Math.max(0.5, Number(q && q.marks) || 1);
    // Explicitly NEVER include correctOption, correctOptionIndex, correctAnswer, explanation, answerKey
    return { id, prompt, type, options, marks };
  },

  sanitizeQuizForStudent(quiz: DocumentFields) {
    if (!quiz) return null;
    const clone = { ...quiz };
    delete clone.answerKey;
    delete clone.correctAnswers;
    delete clone.markingScheme;
    delete clone.correctOption;
    if (Array.isArray(clone.questions)) {
      clone.questions = clone.questions.map((q, i) => this.sanitizeQuestionForStudent(q, i));
    }
    return clone;
  },

  /**
   * Authoritative server-side scoring function (mirrored in Cloudflare Worker).
   * Must NEVER run in student browser to produce authoritative scores.
   */
  calculateScore(questions: DocumentFields[], answerKeyDoc: DocumentFields, submittedAnswers: Record<string,number | string | null> = {}) {
    const answersKey = (answerKeyDoc && answerKeyDoc.answers) ? answerKeyDoc.answers : {};
    const negMarking = Number(answerKeyDoc && answerKeyDoc.markingScheme && answerKeyDoc.markingScheme.negativeMarking) || 0;
    const passingMarks = Number(answerKeyDoc && answerKeyDoc.markingScheme && answerKeyDoc.markingScheme.passingMarks) || 0;

    let score = 0;
    let totalMarks = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let unansweredCount = 0;

    const list = Array.isArray(questions) ? questions : [];
    for (const q of list) {
      const qId = q.id;
      const keyEntry = answersKey[qId];
      const maxMarks = Math.max(0, Number(keyEntry ? keyEntry.marks : q.marks) || 0);
      totalMarks += maxMarks;

      const hasAnswer = Object.prototype.hasOwnProperty.call(submittedAnswers, qId) &&
        submittedAnswers[qId] !== null &&
        submittedAnswers[qId] !== undefined &&
        submittedAnswers[qId] !== '';

      if (!hasAnswer) {
        unansweredCount++;
        continue;
      }

      const selected = Number(submittedAnswers[qId]);
      const expected = keyEntry ? Number(keyEntry.correctOptionIndex) : NaN;
      if (Number.isInteger(selected) && Number.isInteger(expected) && selected === expected) {
        score += maxMarks;
        correctCount++;
      } else {
        score -= negMarking;
        wrongCount++;
      }
    }

    score = Math.max(0, Math.round(score * 100) / 100);
    totalMarks = Math.round(totalMarks * 100) / 100;
    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 10000) / 100 : 0;
    const passed = passingMarks > 0 ? score >= passingMarks : percentage >= 40;

    return {
      score,
      totalMarks,
      percentage,
      passed,
      correctCount,
      wrongCount,
      unansweredCount
    };
  },

  isStudentEligible(student: DocumentFields, quiz: DocumentFields) {
    if (!student || !quiz || quiz.status !== 'PUBLISHED') return false;
    if (String(student.status || '').toUpperCase() !== 'ACTIVE') return false;
    if (String(student.department || '').trim() !== String(quiz.department || '').trim()) return false;
    if (Number(student.semester) !== Number(quiz.semester)) return false;
    if (quiz.programme && quiz.programme !== 'ALL' && String(student.programme || '').trim() !== String(quiz.programme).trim()) {
      return false;
    }
    if (quiz.section && quiz.section !== 'ALL' && String(student.section || '').trim() !== String(quiz.section).trim()) {
      return false;
    }
    const hasExplicitEnrollment = Array.isArray(student.enrolledSubjects) && student.enrolledSubjects.length > 0;
    if (hasExplicitEnrollment) {
      if (quiz.subjectId && !student.enrolledSubjects.includes(quiz.subjectId)) return false;
    } else if (quiz.allowCohortFallback !== true) {
      // Default-deny when authoritative subject enrollment cannot be established
      return false;
    }
    return true;
  },

  // ============================================================
  // Faculty Subject Authorization & Management
  // ============================================================

  async getFacultyAssignedSubjects(actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!this.db || !user) return [];
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    const subjectIds = new Set<string>();

    try {
      if (email) {
        const facDoc = await this.db.collection('faculties').doc(email).get();
        if (facDoc.exists && Array.isArray(facDoc.data().assignedSubjects)) {
          facDoc.data().assignedSubjects.forEach((s: string) => subjectIds.add(String(s).trim()));
        }
      }
      if (uid) {
        const assignSnap = await this.db.collection('facultySubjectAssignments')
          .where('facultyUid', '==', uid)
          .limit(100)
          .get()
          .catch(() => ({ docs: [] }));
        assignSnap.docs.forEach(d => {
          const data = d.data();
          if (data && data.subjectId) subjectIds.add(String(data.subjectId).trim());
        });
      }
    } catch (err) {
      console.warn('[QuizService] Could not fetch faculty subject assignments:', err);
    }

    return Array.from(subjectIds).filter(Boolean);
  },

  async _requireFacultyOrAdmin(actorUser: Actor | null) {
    const user = this._getActor(actorUser);
    if (!user || !['FACULTY', 'ADMIN'].includes(String(user.role || '').toUpperCase())) {
      throw new Error('Unauthorized: Only assigned Faculty or Admin can manage quizzes.');
    }
    return user;
  },

  async _validateQuestionsAndKeys(rawQuestions: QuizQuestionInput[] = []) {
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      throw new Error('A quiz must contain at least one question.');
    }

    const sanitizedQuestions: DocumentFields[] = [];
    const answersMap: Record<string,DocumentFields> = {};
    let totalMarks = 0;

    rawQuestions.forEach((raw, idx) => {
      const q = this.sanitizeQuestionForStudent(raw, idx);
      if (!q.prompt) throw new Error(`Question ${idx + 1} is missing prompt text.`);
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.some(o => !o)) {
        throw new Error(`Question ${idx + 1} must have at least 2 non-empty options.`);
      }
      const correctIdx = Number(raw.correctOptionIndex);
      if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx >= q.options.length) {
        throw new Error(`Question ${idx + 1} has an invalid correct option index.`);
      }
      sanitizedQuestions.push(q);
      answersMap[q.id] = {
        correctOptionIndex: correctIdx,
        marks: q.marks,
        explanation: String(raw.explanation || '').trim()
      };
      totalMarks += q.marks;
    });

    totalMarks = Math.round(totalMarks * 100) / 100;
    return { sanitizedQuestions, answersMap, totalMarks };
  },

  async createQuiz(payload: QuizInput, actorUser: Actor | null = null) {
    const user = await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) throw new Error('Firestore is not initialized.');

    const title = String(payload.title || '').trim();
    const subjectId = String(payload.subjectId || '').trim();
    const department = String(payload.department || '').trim();
    const semester = parseInt(String(payload.semester), 10);
    const programme = String(payload.programme || '').trim() || 'ALL';
    const section = String(payload.section || '').trim() || 'ALL';

    if (!title) throw new Error('Quiz title is required.');
    if (!subjectId) throw new Error('Subject is required.');
    if (!department) throw new Error('Department is required.');
    if (!Number.isInteger(semester) || semester < 1 || semester > 10) {
      throw new Error('Valid semester (1–10) is required.');
    }

    if (String(user.role).toUpperCase() === 'FACULTY') {
      const assigned = await this.getFacultyAssignedSubjects(user);
      if (!assigned.includes(subjectId)) {
        throw new Error(`Access Denied: You are not assigned to subject "${subjectId}".`);
      }
    }

    const deadlineMeta = this.buildDeadlineMetadata(payload.deadlineIstInput || payload.deadlineEpochMs);
    if (deadlineMeta.deadlineEpochMs <= this.getAuthoritativeNowMs()) {
      throw new Error('Quiz deadline (IST) must be in the future.');
    }

    const { sanitizedQuestions, answersMap, totalMarks } = await this._validateQuestionsAndKeys(payload.questions);
    const quizId = payload.quizId || this._generateId('QZ');
    const nowIso = new Date().toISOString();
    const shouldPublish = Boolean(payload.publishNow);
    const uid = this._getUid(user);
    const email = this._getEmail(user);

    const quizDoc = {
      quizId,
      title,
      description: String(payload.description || '').trim(),
      instructions: String(payload.instructions || '').trim(),
      subjectId,
      subjectCode: String(payload.subjectCode || subjectId).trim(),
      subjectName: String(payload.subjectName || subjectId).trim(),
      programme,
      department,
      semester,
      section,
      academicYear: String(payload.academicYear || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2026-27').trim(),
      createdByUid: uid,
      createdByEmail: email,
      createdByName: String(user.name || email).trim(),
      status: shouldPublish ? 'PUBLISHED' : 'DRAFT',
      version: 1,
      deadlineVersion: 1,
      questions: sanitizedQuestions,
      totalMarks,
      durationMinutes: Math.max(1, parseInt(String(payload.durationMinutes), 10) || 30),
      passingMarks: Number(payload.passingMarks) >= 0 ? Number(payload.passingMarks) : Math.ceil(totalMarks * 0.4),
      lateSubmissionsAllowed: false,
      ...deadlineMeta,
      publishedAtEpochMs: shouldPublish ? this.getAuthoritativeNowMs() : null,
      publishedAt: shouldPublish ? nowIso : null,
      hasSubmissions: false,
      submissionCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const answerKeyDoc = {
      quizId,
      subjectId,
      department,
      facultyUid: uid,
      facultyEmail: email,
      answers: answersMap,
      markingScheme: {
        totalMarks,
        negativeMarking: Math.max(0, Number(payload.negativeMarking) || 0),
        passingMarks: quizDoc.passingMarks
      },
      version: 1,
      updatedAt: nowIso,
      updatedBy: email
    };

    const batch = this.db.batch();
    batch.set(this.db.collection('quizzes').doc(quizId), quizDoc);
    batch.set(this.db.collection('quizAnswerKeys').doc(quizId), answerKeyDoc);
    await batch.commit();

    if (shouldPublish) {
      await this._dispatchQuizPublishedNotifications(quizDoc, user);
    }

    return quizDoc;
  },

  async updateQuiz(quizId: string, updates: DocumentFields, actorUser: Actor | null = null) {
    const user = await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) throw new Error('Firestore is not initialized.');

    const quizRef = this.db.collection('quizzes').doc(quizId);
    const snap = await quizRef.get();
    if (!snap.exists) throw new Error('Quiz not found.');
    const existing = snap.data();

    if (String(user.role).toUpperCase() === 'FACULTY' &&
        existing.createdByUid !== this._getUid(user) &&
        existing.createdByEmail !== this._getEmail(user)) {
      throw new Error('Access Denied: You can only edit quizzes you created.');
    }

    const hasSubs = Boolean(existing.hasSubmissions) || Number(existing.submissionCount) > 0;
    const isPublished = existing.status === 'PUBLISHED';

    if (isPublished && updates.status === 'DRAFT') {
      throw new Error('Published quizzes cannot be reverted to DRAFT.');
    }

    const patch: DocumentFields = {
      updatedAt: new Date().toISOString()
    };

    if (updates.title !== undefined) patch.title = String(updates.title).trim();
    if (updates.description !== undefined) patch.description = String(updates.description).trim();
    if (updates.instructions !== undefined) patch.instructions = String(updates.instructions).trim();
    if (updates.durationMinutes !== undefined) {
      patch.durationMinutes = Math.max(1, parseInt(updates.durationMinutes, 10) || 30);
    }

    if (updates.deadlineIstInput !== undefined || updates.deadlineEpochMs !== undefined) {
      const deadlineMeta = this.buildDeadlineMetadata(updates.deadlineIstInput || updates.deadlineEpochMs);
      if (deadlineMeta.deadlineEpochMs !== existing.deadlineEpochMs) {
        Object.assign(patch, deadlineMeta);
        patch.deadlineVersion = (Number(existing.deadlineVersion) || 1) + 1;
      }
    }

    let keyUpdate = null;
    if (updates.questions !== undefined) {
      if (hasSubs) {
        throw new Error('Questions and marking scheme cannot be modified after students have submitted attempts.');
      }
      const { sanitizedQuestions, answersMap, totalMarks } = await this._validateQuestionsAndKeys(updates.questions);
      patch.questions = sanitizedQuestions;
      patch.totalMarks = totalMarks;
      patch.passingMarks = Number(updates.passingMarks) >= 0 ? Number(updates.passingMarks) : Math.ceil(totalMarks * 0.4);
      patch.version = (Number(existing.version) || 1) + (isPublished ? 1 : 0);

      keyUpdate = {
        answers: answersMap,
        markingScheme: {
          totalMarks,
          negativeMarking: Math.max(0, Number(updates.negativeMarking) || 0),
          passingMarks: patch.passingMarks
        },
        version: patch.version,
        updatedAt: patch.updatedAt,
        updatedBy: this._getEmail(user)
      };
    }

    const batch = this.db.batch();
    batch.update(quizRef, patch);
    if (keyUpdate) {
      batch.update(this.db.collection('quizAnswerKeys').doc(quizId), keyUpdate);
    }
    await batch.commit();

    return { ...existing, ...patch };
  },

  async updateDeadline(quizId: string, newIstInputOrEpoch: string | number, actorUser: Actor | null = null) {
    return this.updateQuiz(quizId, { deadlineIstInput: newIstInputOrEpoch }, actorUser);
  },

  async publishQuiz(quizId: string, actorUser: Actor | null = null) {
    const user = await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) throw new Error('Firestore is not initialized.');

    const quizRef = this.db.collection('quizzes').doc(quizId);
    const snap = await quizRef.get();
    if (!snap.exists) throw new Error('Quiz not found.');
    const existing = snap.data();

    if (String(user.role).toUpperCase() === 'FACULTY' &&
        existing.createdByUid !== this._getUid(user) &&
        existing.createdByEmail !== this._getEmail(user)) {
      throw new Error('Access Denied: You can only publish quizzes you created.');
    }

    if (existing.status === 'CANCELLED') {
      throw new Error('Cancelled quizzes cannot be published.');
    }
    if (existing.status === 'PUBLISHED') {
      return existing;
    }
    if (this.isQuizExpired(existing)) {
      throw new Error('Cannot publish a quiz whose IST deadline has already passed.');
    }

    const nowMs = this.getAuthoritativeNowMs();
    const nowIso = new Date(nowMs).toISOString();
    const patch: DocumentFields = {
      status: 'PUBLISHED',
      publishedAtEpochMs: nowMs,
      publishedAt: nowIso,
      updatedAt: nowIso
    };
    await quizRef.update(patch);

    const updated = { ...existing, ...patch };
    const notifResult = await this._dispatchQuizPublishedNotifications(updated, user);
    return { ...updated, notificationsCreated: notifResult.created };
  },

  async cancelQuiz(quizId: string, actorUser: Actor | null = null) {
    const user = await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) throw new Error('Firestore is not initialized.');

    const quizRef = this.db.collection('quizzes').doc(quizId);
    const snap = await quizRef.get();
    if (!snap.exists) throw new Error('Quiz not found.');
    const existing = snap.data();

    if (String(user.role).toUpperCase() === 'FACULTY' &&
        existing.createdByUid !== this._getUid(user) &&
        existing.createdByEmail !== this._getEmail(user)) {
      throw new Error('Access Denied: You can only cancel quizzes you created.');
    }

    const patch: DocumentFields = {
      status: 'CANCELLED',
      cancelledAt: new Date().toISOString(),
      cancelledBy: this._getEmail(user),
      updatedAt: new Date().toISOString()
    };
    await quizRef.update(patch);
    return { ...existing, ...patch };
  },

  async _dispatchQuizPublishedNotifications(quiz: DocumentFields, actorUser: Actor | null) {
    if (!this.db || !quiz || quiz.status !== 'PUBLISHED') return { created: 0 };

    const studentsSnap = await this.db.collection('authorizedUsers')
      .where('department', '==', quiz.department)
      .where('semester', '==', Number(quiz.semester))
      .where('status', '==', 'ACTIVE')
      .limit(500)
      .get()
      .catch(() => ({ docs: [] }));

    const eligible = studentsSnap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .filter(stu => stu.uid && this.isStudentEligible(stu, quiz));

    let created = 0;
    const nowIso = new Date().toISOString();
    const deadlineText = quiz.deadlineIstDisplay || this.formatDeadlineIst(quiz.deadlineEpochMs);

    // Process in safe chunks of 400 (Firestore batch limit is 500)
    for (let i = 0; i < eligible.length; i += 400) {
      const chunk = eligible.slice(i, i + 400);
      const batch = this.db.batch();
      let ops = 0;
      for (const stu of chunk) {
        const docId = this.getPublishNotificationId(quiz.quizId, stu.uid);
        const ref = this.db.collection('notifications').doc(docId);
        // Check existence to avoid overwriting read status on duplicate publish calls
        const existingDoc = await ref.get().catch(() => null);
        if (existingDoc && existingDoc.exists) continue;

        batch.set(ref, {
          id: docId,
          category: 'QUIZ_PUBLISHED',
          recipientUid: stu.uid,
          recipientEmail: String(stu.email || stu.id).toLowerCase(),
          recipientId: stu.uid,
          recipientRole: 'STUDENT',
          title: `New Quiz Published: ${quiz.title}`,
          message: `New quiz "${quiz.title}" for ${quiz.subjectName || quiz.subjectCode} is now live. Deadline: ${deadlineText}.`,
          quizId: quiz.quizId,
          quizTitle: quiz.title,
          subjectId: quiz.subjectId,
          subjectName: quiz.subjectName || quiz.subjectCode,
          deadlineEpochMs: quiz.deadlineEpochMs,
          deadlineIstDisplay: deadlineText,
          relatedModule: 'quizzes',
          createdBy: this._getEmail(actorUser),
          createdAt: nowIso,
          isRead: false,
          pushStatus: 'PENDING',
          pushAttempts: 0
        });
        ops++;
      }
      if (ops > 0) {
        await batch.commit();
        created += ops;
      }
    }

    return { created };
  },

  async getQuizzesForFaculty(actorUser: Actor | null = null) {
    const user = await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) return [];

    let query: CompatQuery = this.db.collection('quizzes');
    if (String(user.role).toUpperCase() === 'FACULTY') {
      query = query.where('createdByUid', '==', this._getUid(user));
    }
    const snap = await query.limit(100).get();
    return snap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => Number(b.createdAt ? Date.parse(b.createdAt) : 0) - Number(a.createdAt ? Date.parse(a.createdAt) : 0));
  },

  async getQuizAnswerKey(quizId: string, actorUser: Actor | null = null) {
    await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) return null;
    const doc = await this.db.collection('quizAnswerKeys').doc(quizId).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },

  async getQuizSubmissions(quizId: string, actorUser: Actor | null = null) {
    await this._requireFacultyOrAdmin(actorUser);
    if (!this.db) return [];
    const snap = await this.db.collection('quizSubmissions')
      .where('quizId', '==', quizId)
      .limit(500)
      .get();
    return snap.docs
      .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
      .toSorted((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
  },

  // ============================================================
  // Student Operations (Read-Only Quizzes + Deterministic Submit)
  // ============================================================

  async getQuizzesForStudent(actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!this.db || !user) return [];

    const email = this._getEmail(user);
    if (user.role !== 'STUDENT' || !email) throw new Error('Invalid student session.');
    // Use the same authoritative roster as the read rule, including enrollment.
    const roster = await this.db.collection('authorizedUsers').doc(email).get();
    if (!roster.exists) throw new Error('Student profile not found.');
    const profile = roster.data();
    if (!profile.department || !profile.semester) return [];

    const targets = (value: string | null | undefined) => [...new Set(['ALL', '', ...(value ? [value] : [])])];
    const cohort = this.db.collection('quizzes')
      .where('status', '==', 'PUBLISHED')
      .where('department', '==', profile.department)
      .where('semester', '==', Number(profile.semester))
      .where('programme', 'in', targets(profile.programme))
      .where('section', 'in', targets(profile.section));
    const subjects = Array.isArray(profile.enrolledSubjects) ? [...new Set(profile.enrolledSubjects)] : [];
    const queries = [];
    // Nine programme/section combinations expand to 54 filters per subject.
    // Combining two subjects would exceed Firestore's 100-filter limit.
    for (const subject of subjects) {
      queries.push(cohort.where('subjectId', '==', subject));
    }
    if (!subjects.length) queries.push(cohort.where('allowCohortFallback', '==', true));
    const snapshots = await Promise.all(queries.map(query => query.limit(100).get()));
    return snapshots.flatMap(snapshot => snapshot.docs)
      .map(doc => this.sanitizeQuizForStudent({ ...doc.data(), id: doc.id, quizId: doc.id })!)
      .filter(q => this.isStudentEligible(profile, q))
      .toSorted((a, b) => Number(a.deadlineEpochMs || 0) - Number(b.deadlineEpochMs || 0))
      .slice(0, 100);
  },

  async getMySubmission(quizId: string, actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    const uid = this._getUid(user);
    const email = this._getEmail(user);
    if (!this.db || !uid || !email || user!.role !== 'STUDENT' || !quizId) throw new Error('Invalid student session.');
    const ref = this.db.collection('quizSubmissions').doc(this.getSubmissionId(quizId, uid));
    const doc = await ref.get();
    if (!doc.exists) return null;
    const data = doc.data();
    if (data.studentUid !== uid || data.studentEmail !== email || data.quizId !== quizId) {
      throw new Error('Submission ownership mismatch.');
    }
    return { ...data, id: doc.id };
  },

  async getMySubmissions(actorUser: Actor | null = null, quizzes: DocumentFields[] | null = null, onUnavailable?: (quizId: string) => void) {
    const user = this._getActor(actorUser);
    const eligible = quizzes || await this.getQuizzesForStudent(user);
    const submissions = [];
    // A list cannot establish the document ID invariant. Read only this user's
    // deterministic IDs, bounding concurrency for a full cohort.
    for (let i = 0; i < eligible.length; i += 10) {
      const results = await Promise.allSettled(eligible.slice(i, i + 10)
        .map(quiz => this.getMySubmission(quiz.quizId, user)));
      for (const [index, result] of results.entries()) {
        if (result.status === 'fulfilled') {
          if (result.value) submissions.push(result.value);
        } else if (result.reason?.code === 'permission-denied') {
          // Missing documents also fail the ownership rule. Never infer write
          // permission or discard the remaining readable history on this result.
          onUnavailable?.(eligible[i + index].quizId);
        } else {
          throw result.reason;
        }
      }
    }
    return submissions;
  },

  async submitQuizAttempt(quizId: string, answersMap: Record<string,number | string | null> = {}, actorUser: Actor | null = null) {
    const user = this._getActor(actorUser);
    if (!user || String(user.role || '').toUpperCase() !== 'STUDENT') {
      throw new Error('Only authenticated students can submit quiz attempts.');
    }
    if (!this.db) throw new Error('Firestore is not initialized.');

    const uid = this._getUid(user);
    const email = this._getEmail(user);
    if (!uid || !email) throw new Error('Invalid student session.');

    // Validate clean answer map structure (questionId -> integer option index)
    const cleanAnswers: Record<string,number> = {};
    if (!answersMap || typeof answersMap !== 'object' || Array.isArray(answersMap)) {
      throw new Error('Invalid answer structure.');
    }
    Object.keys(answersMap).forEach(k => {
      const val = answersMap[k];
      if (val !== null && val !== undefined && val !== '') {
        const n = Number(val);
        if (!Number.isInteger(n) || n < 0) {
          throw new Error(`Invalid option selected for question ${k}.`);
        }
        cleanAnswers[String(k)] = n;
      }
    });

    // Prefer trusted Cloudflare Worker endpoint when configured (authoritative grading + server clock + reminder cancellation)
    const workerUrl = window.PAMS_CONFIG && window.PAMS_CONFIG.QUIZ_WORKER_URL;
    if (workerUrl) {
      const currentAuthUser = window.firebase && firebase.auth ? firebase.auth().currentUser : null;
      const idToken = currentAuthUser ? await currentAuthUser.getIdToken() : '';
      if (!idToken) throw new Error('Authentication token unavailable for quiz submission.');

      const resp = await fetch(`${String(workerUrl).replace(/\/$/, '')}/api/quiz/submit`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ quizId, answers: cleanAnswers })
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(body.error || 'Quiz submission rejected by server.');
      }
      return body;
    }

    // Spark-plan Firestore fallback:
    // Rules enforce deterministic ID, enrollment, duplicate block, request.time < deadlineEpochMs,
    // and ZERO client-supplied score/totalMarks/passed/gradedAt fields.
    const quizSnap = await this.db.collection('quizzes').doc(quizId).get();
    if (!quizSnap.exists) throw new Error('Quiz not found.');
    const quiz = quizSnap.data();

    if (quiz.status !== 'PUBLISHED') {
      throw new Error('This quiz is not available for submission.');
    }
    if (this.isQuizExpired(quiz)) {
      throw new Error('QUIZ IS OVER — deadline has passed.');
    }

    const subId = this.getSubmissionId(quizId, uid);
    const subRef = this.db.collection('quizSubmissions').doc(subId);
    // Missing documents are unreadable. The immutable create rule checks
    // nonexistence atomically and forbids student updates to a submitted ID.

    const serverTimestamp = (window.firebase && firebase.firestore && firebase.firestore.FieldValue)
      ? firebase.firestore.FieldValue.serverTimestamp()
      : new Date().toISOString();

    const payload: DocumentFields = {
      quizId,
      quizTitle: quiz.title || '',
      subjectId: quiz.subjectId || '',
      subjectCode: quiz.subjectCode || '',
      subjectName: quiz.subjectName || '',
      studentUid: uid,
      studentEmail: email,
      studentName: String(user.name || email),
      programme: String(user.programme || quiz.programme || ''),
      department: String(user.department || quiz.department || ''),
      semester: Number(user.semester || quiz.semester || 0),
      section: String(user.section || quiz.section || ''),
      quizVersion: Number(quiz.version) || 1,
      quizDeadlineEpochMs: Number(quiz.deadlineEpochMs),
      answers: cleanAnswers,
      status: 'SUBMITTED_PENDING_GRADE',
      submittedAt: serverTimestamp
    } satisfies StoredAttempt<typeof serverTimestamp>;

    try {
      await subRef.set(payload);
    } catch (error) {
      if ((error as ServiceFailure).code === 'permission-denied') {
        const prior = await this.getMySubmission(quizId, user).catch(() => null);
        if (prior) throw new Error('You have already submitted this quiz.', { cause: error });
      }
      throw error;
    }
    return {
      submissionId: subId,
      status: 'SUBMITTED_PENDING_GRADE',
      gradingNote: 'Submission recorded with server timestamp. Final score will be calculated by the trusted grading backend.',
      ...payload
    };
  }
};

window.QuizService = QuizService;

