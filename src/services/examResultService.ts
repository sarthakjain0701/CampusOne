/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - EXAMINATION RESULT SERVICE
   With Global Role-Based Access Control & Faculty Subject Privacy
   ========================================================================== */

const ExamResultService = {
  // Inject the Data Access Layer (Repository)
  // This allows swapping between Local Database and Firebase without changing business logic
  repository: window.examResultRepository,

  async getAllResults() {
    return await this.repository.getAll();
  },

  async getResultById(id: string): Promise<DocumentFields | null> {
    return await this.repository.getById(id);
  },

  async getStudentResults(studentId: string, semester: number | null = null, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);

    // Abstracted data fetch via repository
    let list = await this.repository.getByStudent(studentId, semester);

    if (user && typeof AuthorizationService !== 'undefined') {
      list = await AuthorizationService.filterStudentResultForRole(user, list);
    }

    return list;
  },

  async getPublishedResults(studentId: string, semester: number | null = null, actorUser: Actor | null = null) {
    const list = await this.getStudentResults(studentId, semester, actorUser);
    return list.filter(r => r.status === 'PUBLISHED');
  },

  async calculateStudentSummary(studentId: string, semester: number | null = null, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const results = await this.getPublishedResults(studentId, semester, user);

    if (results.length === 0 || (user && AuthorizationService.isAcademicStaff(user))) {
      // Faculty is NOT allowed to view overall student CGPA or overall PASS/FAIL across all subjects!
      return { totalMarks: 0, maxMarks: 0, percentage: 0, sgpa: 0.0, status: 'N/A', isFacultyRestricted: AuthorizationService.isAcademicStaff(user) };
    }

    let totalEarned = 0;
    let totalMax = 0;
    let totalGradePointsCredits = 0;
    let totalCredits = 0;
    let hasFail = false;

    // Grade to Grade Point Mapping (Poornima/RTU Standard)
    const gradePointMap: Record<string,number> = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'P': 4, 'F': 0 };

    results.forEach(r => {
      totalEarned += Number(r.marks || 0);
      totalMax += Number(r.maxMarks || 100);

      const credits = Number(r.credits || 4);
      const points = gradePointMap[r.grade] !== undefined ? gradePointMap[r.grade] : 7;
      totalGradePointsCredits += points * credits;
      totalCredits += credits;

      if (r.grade === 'F' || (r.marks / r.maxMarks) < 0.4) {
        hasFail = true;
      }
    });

    const percentage = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
    const sgpa = totalCredits > 0 ? Number((totalGradePointsCredits / totalCredits).toFixed(2)) : 0;

    return {
      totalMarks: totalEarned,
      maxMarks: totalMax,
      percentage: percentage,
      sgpa: sgpa,
      status: hasFail ? 'FAIL' : 'PASS',
      isFacultyRestricted: false
    };
  },

  async createResult(data: ResultInput, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);

    if (user && typeof AuthorizationService !== 'undefined') {
      if (!(await AuthorizationService.canEditResult(user, data.subjectId, data.sectionId))) {
        throw new Error("Access Denied: You are not authorized to create result records for this subject.");
      }
    }

    if (!Validation.isRequired(data.studentId)) throw new Error("Student selection is required.");
    if (!Validation.isRequired(data.subjectId)) throw new Error("Subject selection is required.");
    if (!Validation.isRequired(data.semester)) throw new Error("Semester is required.");

    const marks = Number(data.marks);
    const maxMarks = Number(data.maxMarks || 100);

    if (isNaN(marks) || marks < 0) throw new Error("Marks cannot be negative.");
    if (marks > maxMarks) throw new Error(`Marks cannot exceed maximum marks (${maxMarks}).`);

    // Duplicate check
    // Preserve the legacy synchronous lookup failure. Awaiting here would
    // allow writes on a path that currently stops before the repository call.
    const results = this.getAllResults();
    if (!Array.isArray(results)) throw new TypeError("this.getAllResults(...).find is not a function");
    const existing = results.find((r: DocumentFields) =>
      r.studentId === data.studentId &&
      r.subjectId === data.subjectId &&
      Number(r.semester) === Number(data.semester) &&
      r.academicYear === (data.academicYear || "2026-27")
    );

    if (existing) {
      throw new Error("Duplicate Result Entry: A result record already exists for this student, subject, and semester.");
    }

    const newResult = {
      id: "RES_" + String(Date.now()).slice(-6),
      studentId: data.studentId,
      semester: Number(data.semester),
      academicYear: data.academicYear || "2026-27",
      subjectId: data.subjectId,
      marks: marks,
      maxMarks: maxMarks,
      grade: data.grade || this.calculateGrade(marks, maxMarks),
      credits: Number(data.credits || 4),
      status: data.status || "UNPUBLISHED",
      publishedAt: data.status === "PUBLISHED" ? new Date().toISOString().split('T')[0] : null,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0]
    };

    const created = await this.repository.create(newResult);
    if (created && created.status === 'PUBLISHED') {
      this._notifyResultPublished(created).catch(() => {});
    }
    return created;
  },

  calculateGrade(marks: number, maxMarks = 100) {
    const pct = (marks / maxMarks) * 100;
    if (pct >= 90) return 'O';
    if (pct >= 85) return 'A+';
    if (pct >= 75) return 'A';
    if (pct >= 65) return 'B+';
    if (pct >= 55) return 'B';
    if (pct >= 45) return 'C';
    if (pct >= 40) return 'P';
    return 'F';
  },

  updateResult(id: string, data: DocumentFields, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const existing = this.getResultById(id);
    if (!existing) throw new Error("Result record not found.");

    if (user && typeof AuthorizationService !== 'undefined') {
      if (!AuthorizationService.canEditResult(user, Reflect.get(existing, 'subjectId'), Reflect.get(existing, 'sectionId'))) {
        throw new Error("Access Denied: You are not authorized to update results for this subject.");
      }
    }

    if (data.marks !== undefined) {
      const marks = Number(data.marks);
      const maxMarks = Number(data.maxMarks || 100);
      if (isNaN(marks) || marks < 0) throw new Error("Marks cannot be negative.");
      if (marks > maxMarks) throw new Error(`Marks cannot exceed maximum marks (${maxMarks}).`);
      data.grade = data.grade || this.calculateGrade(marks, maxMarks);
    }
    return this.repository.update(id, data);
  },

  async publishResult(id: string, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const existing = await this.getResultById(id);
    if (!existing) throw new Error("Result record not found.");

    if (user && typeof AuthorizationService !== 'undefined') {
      if (!(await AuthorizationService.canEditResult(user, existing.subjectId, existing.sectionId))) {
        throw new Error("Access Denied: You are not authorized to publish results for this subject.");
      }
    }

    const updated = await this.repository.update(id, {
      status: 'PUBLISHED',
      publishedAt: new Date().toISOString().split('T')[0]
    });
    if (updated) {
      this._notifyResultPublished({ ...existing, ...updated }).catch(() => {});
    }
    return updated;
  },

  async _notifyResultPublished(resultDoc: DocumentFields) {
    if (!window.notificationService || !window.notificationService.createDeterministicNotification || !resultDoc || !resultDoc.studentId) return;
    const stuSlug = String(resultDoc.studentId).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const sem = resultDoc.semester || 'cur';
    const sub = String(resultDoc.subjectId || 'all').replace(/[^a-zA-Z0-9_-]/g, '_');
    const docId = `exam-result-pub-${stuSlug}-sem${sem}-${sub}`;
    await window.notificationService.createDeterministicNotification(docId, {
      title: 'Examination Results Published',
      message: `Your Semester ${sem} examination results have been published. Open Exam Results to view details.`,
      recipientId: resultDoc.studentEmail || resultDoc.studentId,
      recipientEmail: resultDoc.studentEmail || (String(resultDoc.studentId).includes('@') ? String(resultDoc.studentId).toLowerCase() : ''),
      recipientRole: 'STUDENT',
      type: 'SUCCESS',
      priority: 'HIGH',
      category: 'EXAM_RESULTS_PUBLISHED',
      relatedModule: 'exam-results'
    });
  },

  unpublishResult(id: string, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const existing = this.getResultById(id);
    if (!existing) throw new Error("Result record not found.");

    if (user && typeof AuthorizationService !== 'undefined') {
      if (!AuthorizationService.canEditResult(user, Reflect.get(existing, 'subjectId'), Reflect.get(existing, 'sectionId'))) {
        throw new Error("Access Denied: You are not authorized to unpublish results for this subject.");
      }
    }

    return this.repository.update(id, {
      status: 'UNPUBLISHED',
      publishedAt: null
    });
  },

  async deleteResult(id: string, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    const existing = this.getResultById(id);
    if (!existing) throw new Error("Result record not found.");

    if (user && typeof AuthorizationService !== 'undefined') {
      if (!AuthorizationService.canEditResult(user, Reflect.get(existing, 'subjectId'), Reflect.get(existing, 'sectionId'))) {
        throw new Error("Access Denied: You are not authorized to delete results for this subject.");
      }
    }

    this.repository.delete(id);
  },

  async searchResults({ studentId, semester, subjectId, status }: DocumentFields, actorUser: Actor | null = null) {
    const user = actorUser || (typeof authService !== 'undefined' ? authService.getCurrentUser() : null);
    let list: DocumentFields[] | Promise<DocumentFields[]> = this.getAllResults();

    if (user && typeof AuthorizationService !== 'undefined') {
      list = await AuthorizationService.filterStudentResultForRole(user, list);
    }

    if (studentId && studentId !== 'ALL') {
      if (!Array.isArray(list)) throw new TypeError("list.filter is not a function");
      list = list.filter((r: DocumentFields) => r.studentId === studentId);
    }
    if (semester && semester !== 'ALL') {
      if (!Array.isArray(list)) throw new TypeError("list.filter is not a function");
      list = list.filter((r: DocumentFields) => Number(r.semester) === Number(semester));
    }
    if (subjectId && subjectId !== 'ALL') {
      if (!Array.isArray(list)) throw new TypeError("list.filter is not a function");
      list = list.filter((r: DocumentFields) => r.subjectId === subjectId);
    }
    if (status && status !== 'ALL') {
      if (!Array.isArray(list)) throw new TypeError("list.filter is not a function");
      list = list.filter((r: DocumentFields) => r.status === status);
    }

    return list;
  }
};

window.ExamResultService = ExamResultService;

