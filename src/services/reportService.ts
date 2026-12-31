/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - REPORT SERVICE
   Authoritative Firestore-backed, filter-first, bounded & paginated reporting.
   Authorization enforced at service layer via AuthorizationService.
   Never silently substitutes MOCK_DATA/DataStore when Firestore queries fail.
   ========================================================================== */

const ReportService = {
  PAGE_SIZE: 200,
  MAX_PAGES: 25,

  _getDb() {
    if (window.FirebaseService && window.FirebaseService.db) {
      return window.FirebaseService.db;
    }
    throw new Error('Firestore database is not initialized.');
  },

  _classifyError(err: unknown): { error: string; errorType: 'PERMISSION_DENIED' | 'QUERY_FAILED' } {
    const code = String((err as ServiceFailure)?.code || '');
    const msg = err instanceof Error ? err.message : String(err || 'Database query failed.');
    if (code === 'permission-denied' || /permission[- ]denied|access denied/i.test(msg)) {
      return { error: 'Access Denied: You do not have permission to read the requested report data.', errorType: 'PERMISSION_DENIED' };
    }
    return { error: `Unable to load report data from Firestore: ${msg}`, errorType: 'QUERY_FAILED' };
  },

  async _fetchAllPaged(baseQuery: CompatQuery): Promise<DocumentFields[]> {
    const rows: DocumentFields[] = [];
    let lastDoc: QueryDocument | null = null;
    for (let page = 0; page < this.MAX_PAGES; page++) {
      let q = baseQuery.limit(this.PAGE_SIZE);
      if (lastDoc) q = q.startAfter(lastDoc);
      const snap = await q.get();
      snap.forEach(doc => {
        rows.push({ id: doc.id, ...doc.data() });
      });
      if (snap.docs.length < this.PAGE_SIZE) return rows;
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    throw new Error(`Report query exceeded safe page cap (${this.PAGE_SIZE * this.MAX_PAGES} records). Narrow filters and retry.`);
  },

  async _getSubjectsMap(subjectIds: string[]): Promise<Map<string, DocumentFields>> {
    const map = new Map<string, DocumentFields>();
    const db = this._getDb();
    const unique = [...new Set(subjectIds.filter(Boolean))];
    // Bounded parallel doc lookups (avoids reading unrelated subjects)
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += 20) chunks.push(unique.slice(i, i + 20));
    for (const chunk of chunks) {
      const snaps = await Promise.all(chunk.map(sid => db.collection('subjects').doc(sid).get()));
      snaps.forEach(s => {
        if (s.exists) map.set(s.id, { id: s.id, ...s.data() });
      });
    }
    return map;
  },

  async _getAuthorizedAssignmentsForFaculty(user: Actor): Promise<DocumentFields[]> {
    const db = this._getDb();
    const ids = (window.MasterTimetableService && window.MasterTimetableService.resolveAuthorizedFacultyIds)
      ? await window.MasterTimetableService.resolveAuthorizedFacultyIds(user)
      : [String(user.uid || user.id || '')].filter(Boolean);
    if (ids.length === 0) return [];
    const byId = new Map<string, DocumentFields>();
    const snaps = await Promise.all(
      ids.map(fid => this._fetchAllPaged(db.collection('assignments').where('facultyId', '==', fid)))
    );
    snaps.forEach(list => list.forEach(a => {
      if (a.status !== 'INACTIVE') byId.set(a.id, a);
    }));
    return [...byId.values()];
  },

  _csvCell(val: unknown): string {
    const raw = String(val ?? '');
    const safe = /^[\s\t\r]*[=+\-@\t\r]/.test(raw) || /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  },

  /* -----------------------------------------------------------------------
     FILTER OPTIONS — live Firestore metadata (bounded, zero mock fallback)
  ----------------------------------------------------------------------- */

  async getAcademicYears(user: Actor): Promise<string[]> {
    if (!user) return [];
    const db = this._getDb();
    let classes: DocumentFields[];
    if (AuthorizationService.isAcademicStaff(user)) {
      const assignments = await this._getAuthorizedAssignmentsForFaculty(user);
      const classIds = [...new Set(assignments.map(a => a.classId).filter(Boolean))];
      if (classIds.length === 0) return [];
      const snaps = await Promise.all(classIds.slice(0, 60).map(cid => db.collection('classes').doc(cid).get()));
      classes = snaps.filter(s => s.exists).map(s => ({ id: s.id, ...s.data() }));
    } else {
      classes = await this._fetchAllPaged(db.collection('classes'));
    }
    const years = [...new Set(classes.map(c => c.academicYear || c.academicSession).filter(Boolean).map(String))];
    return years.sort().reverse();
  },

  async getDepartments(user: Actor): Promise<DocumentFields[]> {
    if (!user) return [];
    const db = this._getDb();
    const allDepts = await this._fetchAllPaged(db.collection('departments'));
    if (user.role === 'ADMIN') return allDepts;
    if (AuthorizationService.isAcademicStaff(user)) {
      const assignments = await this._getAuthorizedAssignmentsForFaculty(user);
      const subjectMap = await this._getSubjectsMap(assignments.map(a => a.subjectId));
      const deptNames = new Set(
        [...subjectMap.values()].map(s => String(s.department || '')).filter(Boolean)
      );
      return allDepts.filter(d => deptNames.has(String(d.name || '')));
    }
    return [];
  },

  async getSemesters(user: Actor, department: string): Promise<number[]> {
    if (!user || !department) return [];
    const db = this._getDb();
    let classes = await this._fetchAllPaged(db.collection('classes').where('department', '==', department));
    if (AuthorizationService.isAcademicStaff(user)) {
      const assignments = await this._getAuthorizedAssignmentsForFaculty(user);
      const allowed = new Set(assignments.map(a => a.classId));
      classes = classes.filter(c => allowed.has(c.id));
    }
    const semesters = [...new Set(classes.map(c => Number(c.semester)).filter(n => Number.isFinite(n) && n > 0))];
    return semesters.sort((a, b) => a - b);
  },

  async getSections(user: Actor, department: string, semester: number): Promise<DocumentFields[]> {
    if (!user || !department || !semester) return [];
    const db = this._getDb();
    let classes = await this._fetchAllPaged(
      db.collection('classes')
        .where('department', '==', department)
        .where('semester', '==', Number(semester))
    );
    if (AuthorizationService.isAcademicStaff(user)) {
      const assignments = await this._getAuthorizedAssignmentsForFaculty(user);
      const allowed = new Set(assignments.map(a => a.classId));
      classes = classes.filter(c => allowed.has(c.id));
    }
    return classes.map(c => ({ id: c.id, section: c.section, name: c.name }));
  },

  async getSubjectsForClass(user: Actor, classId: string): Promise<DocumentFields[]> {
    if (!user || !classId) return [];
    const db = this._getDb();
    let relevantAssignments = await this._fetchAllPaged(
      db.collection('assignments').where('classId', '==', classId)
    );
    relevantAssignments = relevantAssignments.filter(a => a.status !== 'INACTIVE');
    if (AuthorizationService.isAcademicStaff(user)) {
      const facAssignments = await this._getAuthorizedAssignmentsForFaculty(user);
      const allowedSubjects = new Set(facAssignments.map(a => a.subjectId));
      relevantAssignments = relevantAssignments.filter(a => allowedSubjects.has(a.subjectId));
    }
    const subjectIds = [...new Set(relevantAssignments.map(a => a.subjectId).filter(Boolean))];
    const subjectMap = await this._getSubjectsMap(subjectIds);
    return subjectIds.map(sid => subjectMap.get(sid)).filter((s): s is DocumentFields => Boolean(s));
  },

  /* -----------------------------------------------------------------------
     REGISTRATION NUMBER SEARCH — targeted Firestore lookup (no roster dump)
  ----------------------------------------------------------------------- */

  async searchStudentByRegNo(regNo: string, user: Actor) {
    if (!user || !regNo || !String(regNo).trim()) return { error: 'Invalid search.', errorType: 'EMPTY' };
    const clean = String(regNo).trim();
    const db = this._getDb();
    try {
      const candidates = [
        db.collection('authorizedUsers').where('registrationNumber', '==', clean).limit(2).get(),
        db.collection('authorizedUsers').where('registrationNo', '==', clean).limit(2).get(),
        db.collection('authorizedUsers').where('rollNumber', '==', clean.toUpperCase()).limit(2).get()
      ];
      if (clean !== clean.toUpperCase()) {
        candidates.push(db.collection('authorizedUsers').where('registrationNumber', '==', clean.toUpperCase()).limit(2).get());
      }
      const snaps = await Promise.all(candidates);
      let foundDoc: DocumentFields | null = null;
      for (const s of snaps) {
        if (!s.empty) {
          foundDoc = { id: s.docs[0].id, email: s.docs[0].id, ...s.docs[0].data() };
          break;
        }
      }
      if (!foundDoc) {
        return { error: `No student found with registration number "${clean}".`, errorType: 'EMPTY' };
      }
      if (AuthorizationService.isAcademicStaff(user)) {
        const facAssignments = await this._getAuthorizedAssignmentsForFaculty(user);
        const allowedClasses = new Set(facAssignments.map(a => a.classId));
        if (!allowedClasses.has(foundDoc.classId)) {
          return { error: 'Access Denied: This student is not in your assigned class/subject.', errorType: 'PERMISSION_DENIED' };
        }
      }
      return { student: foundDoc };
    } catch (err) {
      return this._classifyError(err);
    }
  },

  async generateStudentReport(studentId: string, user: Actor) {
    if (!user) return { error: 'Not authenticated.', errorType: 'PERMISSION_DENIED' };
    if (user.role === 'STUDENT') return { error: 'Access Denied: Students are not authorized to access Reports & Analytics.', errorType: 'PERMISSION_DENIED' };

    const db = this._getDb();
    try {
      const stuDoc = await db.collection('authorizedUsers').doc(studentId).get();
      if (!stuDoc.exists) {
        return { error: 'Student not found.', errorType: 'MISSING_DATA' };
      }
      const student: DocumentFields = { id: stuDoc.id, email: stuDoc.id, ...stuDoc.data() };

      if (AuthorizationService.isAcademicStaff(user)) {
        const facAssignments = await this._getAuthorizedAssignmentsForFaculty(user);
        const allowedClasses = new Set(facAssignments.map(a => a.classId));
        if (!allowedClasses.has(student.classId)) {
          return { error: 'Access Denied: This student is not in your assigned class/subject.', errorType: 'PERMISSION_DENIED' };
        }
      }

      const ownerIds = [...new Set([student.id, student.email, student.uid].filter(Boolean).map(String))];
      const attSnaps = await Promise.all(
        ownerIds.map(oid => this._fetchAllPaged(db.collection('attendance').where('studentId', '==', oid)))
      );
      const attById = new Map<string, DocumentFields>();
      attSnaps.forEach(list => list.forEach(rec => attById.set(rec.id, rec)));
      const allAttendance = [...attById.values()];

      let relevantAssignments: DocumentFields[] = student.classId
        ? (await this._fetchAllPaged(db.collection('assignments').where('classId', '==', student.classId))).filter(a => a.status !== 'INACTIVE')
        : [];
      if (AuthorizationService.isAcademicStaff(user)) {
        const facAssignments = await this._getAuthorizedAssignmentsForFaculty(user);
        const allowedSubjects = new Set(facAssignments.map(a => a.subjectId));
        relevantAssignments = relevantAssignments.filter(a => allowedSubjects.has(a.subjectId));
      }

      const subjectIds = [...new Set([
        ...relevantAssignments.map(a => a.subjectId),
        ...allAttendance.map(a => a.subjectId)
      ].filter(Boolean))];
      const subjectMap = await this._getSubjectsMap(subjectIds);

      const rows = subjectIds.map(sid => {
        const subject = subjectMap.get(sid);
        const records = allAttendance.filter(a => a.subjectId === sid);
        const total = records.length;
        const present = records.filter(a => a.status === 'PRESENT').length;
        const absent = total - present;
        const calc = total > 0
          ? AttendanceCalculator.calculateAttendance(present, total)
          : { total: 0, present: 0, absent: 0, percentage: 0, status: 'NO_DATA' };
        return {
          subjectCode: subject?.code || sid,
          subjectName: subject?.name || sid,
          total, present, absent,
          percentage: calc.percentage,
          status: calc.status
        };
      });

      const totalPresent = rows.reduce((s, r) => s + r.present, 0);
      const totalClasses = rows.reduce((s, r) => s + r.total, 0);
      const overallCalc = totalClasses > 0
        ? AttendanceCalculator.calculateAttendance(totalPresent, totalClasses)
        : { total: 0, present: 0, absent: 0, percentage: 0, status: 'NO_DATA' };
      return { student, rows, overall: overallCalc, noAttendanceRecorded: totalClasses === 0 };
    } catch (err) {
      return this._classifyError(err);
    }
  },

  /* -----------------------------------------------------------------------
     FILTERED SECTION / SUBJECT ATTENDANCE REPORT (Live Firestore, Paginated)
  ----------------------------------------------------------------------- */

  async generateAttendanceReport(filters: AttendanceFilters, user: Actor) {
    if (!user) return { error: 'Not authenticated.', errorType: 'PERMISSION_DENIED' };
    if (user.role === 'STUDENT') return { error: 'Access Denied: Students are not authorized to access Reports & Analytics.', errorType: 'PERMISSION_DENIED' };
    const { academicYear, classId, subjectId, dateFrom, dateTo } = filters;
    if (!classId) return { error: 'Please select at least a Section to generate a report.', errorType: 'EMPTY' };

    const db = this._getDb();
    try {
      if (AuthorizationService.isAcademicStaff(user)) {
        const facAssignments = await this._getAuthorizedAssignmentsForFaculty(user);
        const allowedClasses = new Set(facAssignments.map(a => a.classId));
        const allowedSubjects = new Set(facAssignments.map(a => a.subjectId));
        if (!allowedClasses.has(classId)) {
          return { error: 'Access Denied: You are not authorized to view this section.', errorType: 'PERMISSION_DENIED' };
        }
        if (subjectId && !allowedSubjects.has(subjectId)) {
          return { error: 'Access Denied: You are not authorized to view this subject.', errorType: 'PERMISSION_DENIED' };
        }
      }

      const classDoc = await db.collection('classes').doc(classId).get();
      if (!classDoc.exists) {
        return { error: 'Selected section was not found in Firestore.', errorType: 'MISSING_DATA' };
      }
      const classData = classDoc.data() || {};

      // Fetch students matching classId OR (department, semester, section), deduplicated by doc ID
      const studentQueries: Promise<DocumentFields[]>[] = [
        this._fetchAllPaged(db.collection('authorizedUsers').where('classId', '==', classId))
      ];
      if (classData.department && classData.semester !== undefined && classData.section) {
        studentQueries.push(
          this._fetchAllPaged(
            db.collection('authorizedUsers')
              .where('role', '==', 'STUDENT')
              .where('department', '==', classData.department)
              .where('semester', '==', classData.semester)
              .where('section', '==', classData.section)
          )
        );
      }
      const stuLists = await Promise.all(studentQueries);
      const stuMap = new Map<string, DocumentFields>();
      stuLists.forEach(list => list.forEach(s => {
        if (String(s.role || 'STUDENT').toUpperCase() === 'STUDENT') {
          stuMap.set(s.id, { ...s, email: s.email || s.id });
        }
      }));

      let classStudents = [...stuMap.values()].filter(s => String(s.status || 'ACTIVE').toUpperCase() !== 'INACTIVE');
      if (academicYear) {
        classStudents = classStudents.filter(s =>
          s.academicYear === academicYear || s.academicSession === academicYear
        );
      }
      classStudents.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
      if (classStudents.length === 0) {
        return { error: 'No students found for the selected filters.', errorType: 'EMPTY' };
      }

      // Bounded paginated attendance fetch (equality-only query avoids extra composite index dependency)
      let attQuery: CompatQuery = db.collection('attendance').where('classId', '==', classId);
      if (subjectId) attQuery = attQuery.where('subjectId', '==', subjectId);
      let attendanceRecords = await this._fetchAllPaged(attQuery);
      if (dateFrom) attendanceRecords = attendanceRecords.filter(a => String(a.date || '') >= dateFrom);
      if (dateTo) attendanceRecords = attendanceRecords.filter(a => String(a.date || '') <= dateTo);

      const rows = classStudents.map(student => {
        const stuIds = new Set([student.id, student.email, student.uid].filter(Boolean).map(String));
        const stuRecords = attendanceRecords.filter(a => stuIds.has(String(a.studentId || '')) || (a.studentEmail && stuIds.has(String(a.studentEmail))));
        const total = stuRecords.length;
        const present = stuRecords.filter(a => a.status === 'PRESENT').length;
        const absent = total - present;
        const calc = total > 0
          ? AttendanceCalculator.calculateAttendance(present, total)
          : { total: 0, present: 0, absent: 0, percentage: 0, status: 'NO_DATA' };
        return {
          studentId: student.id,
          name: student.name || student.id,
          regNo: student.registrationNumber || student.registrationNo || student.rollNumber || '',
          department: student.department || classData.department || '',
          section: student.section || classData.section || '',
          semester: student.semester ?? classData.semester ?? '',
          total, present, absent,
          percentage: calc.percentage,
          status: calc.status
        };
      });

      const totalStudents = rows.length;
      const totalClasses = subjectId
        ? [...new Set(attendanceRecords.map(a => a.date))].length
        : [...new Set(attendanceRecords.map(a => `${a.subjectId}_${a.date}`))].length;
      const totalPresent = rows.reduce((s, r) => s + r.present, 0);
      const totalAbsent = rows.reduce((s, r) => s + r.absent, 0);
      const withData = rows.filter(r => r.total > 0);
      const avgPercentage = withData.length > 0
        ? Math.round(withData.reduce((s, r) => s + r.percentage, 0) / withData.length)
        : 0;
      const lowCount = withData.filter(r => r.percentage < 75).length;

      const distribution = {
        excellent: withData.filter(r => r.percentage >= 90).length,
        good: withData.filter(r => r.percentage >= 75 && r.percentage < 90).length,
        warning: withData.filter(r => r.percentage >= 60 && r.percentage < 75).length,
        critical: withData.filter(r => r.percentage < 60).length
      };

      const chartRows = rows.toSorted((a, b) => b.percentage - a.percentage).slice(0, 12);
      const subjectObj = subjectId ? (await this._getSubjectsMap([subjectId])).get(subjectId) : null;

      return {
        rows,
        summary: { totalStudents, totalClasses, totalPresent, totalAbsent, avgPercentage, lowCount },
        distribution,
        noAttendanceRecorded: totalClasses === 0,
        chart: {
          labels: chartRows.map(r => String(r.name || '').split(' ')[0]),
          data: chartRows.map(r => r.percentage)
        },
        meta: {
          subjectName: subjectObj ? `${subjectObj.code} — ${subjectObj.name}` : 'All Subjects',
          classId, dateFrom, dateTo
        }
      };
    } catch (err) {
      return this._classifyError(err);
    }
  },

  async generateLowAttendanceReport(filters: AttendanceFilters, threshold: number, user: Actor) {
    const result = await this.generateAttendanceReport(filters, user);
    if ('error' in result && result.error) return result;
    const pct = Number(threshold) || 75;
    // Only flag students who actually have recorded attendance (distinguishes valid 0% from no classes recorded)
    const lowRows = result.rows!.filter(r => r.total > 0 && r.percentage < pct);
    if (lowRows.length === 0) {
      return {
        error: result.noAttendanceRecorded
          ? 'No attendance has been recorded for the selected filters yet.'
          : `No students found below ${pct}% attendance for the selected filters.`,
        errorType: 'EMPTY'
      };
    }
    return {
      ...result,
      rows: lowRows,
      summary: { ...result.summary, totalStudents: lowRows.length },
      isLowAttendance: true,
      threshold: pct
    };
  },

  /* -----------------------------------------------------------------------
     CSV EXPORT (RFC-4180 quote-escaped, exact existing columns preserved)
  ----------------------------------------------------------------------- */

  exportReportCSV(reportData: DocumentFields, meta: DocumentFields) {
    if (!reportData || !reportData.rows) return;
    const { rows, summary } = reportData;
    const lines: string[] = [this._csvCell('PAMS Attendance Report')];
    if (meta) {
      if (meta.subjectName) lines.push(`${this._csvCell('Subject')},${this._csvCell(meta.subjectName)}`);
      if (meta.dateFrom || meta.dateTo) lines.push(`${this._csvCell('Period')},${this._csvCell(`${meta.dateFrom || 'Start'} to ${meta.dateTo || 'Today'}`)}`);
    }
    lines.push(`${this._csvCell('Generated')},${this._csvCell(new Date().toLocaleString('en-IN'))}`);
    lines.push('');
    lines.push(['Registration No.', 'Student Name', 'Department', 'Section', 'Semester', 'Present', 'Absent', 'Total Classes', 'Attendance %', 'Status'].map(h => this._csvCell(h)).join(','));
    rows.forEach((r: DocumentFields) => {
      lines.push([
        this._csvCell(r.regNo),
        this._csvCell(r.name),
        this._csvCell(r.department),
        this._csvCell(r.section),
        this._csvCell(r.semester ?? ''),
        Number(r.present) || 0,
        Number(r.absent) || 0,
        Number(r.total) || 0,
        this._csvCell(r.status === 'NO_DATA' ? '—' : `${r.percentage}%`),
        this._csvCell(r.status)
      ].join(','));
    });
    if (summary) {
      lines.push('');
      lines.push('Summary,,,,,,,,');
      lines.push(`${this._csvCell('Total Students')},${Number(summary.totalStudents) || 0}`);
      lines.push(`${this._csvCell('Average Attendance')},${this._csvCell(`${summary.avgPercentage}%`)}`);
      lines.push(`${this._csvCell('Low Attendance (<75%)')},${Number(summary.lowCount) || 0}`);
    }
    const csv = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PAMS_Report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    UIService.showToast('Report exported as CSV.', 'success');
  }
};

window.ReportService = ReportService;
