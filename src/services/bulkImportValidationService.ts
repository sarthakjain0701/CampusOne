/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - BULK IMPORT VALIDATION SERVICE
   Validates all 7 student information categories, auto-detects & maps
   college Excel/CSV columns, enforces Firestore duplicate checks (no
   MOCK_DATA.students lookup), and protects additionalInfo from privilege keys.
   ========================================================================== */

const STUDENT_FIELD_SCHEMA = [
  // Category 1: Personal Information
  { key: 'name', category: 'Personal', label: 'Full Name', required: true, synonyms: ['full name', 'name', 'student name', 'candidate name'] },
  { key: 'firstName', category: 'Personal', label: 'First Name', required: false, synonyms: ['first name', 'firstname', 'given name'] },
  { key: 'dob', category: 'Personal', label: 'Date of Birth', required: true, synonyms: ['date of birth', 'dob', 'birth date', 'date of birth (yyyy-mm-dd)'] },
  { key: 'gender', category: 'Personal', label: 'Gender', required: true, synonyms: ['gender', 'sex'] },

  // Category 2: Contact Information
  { key: 'phone', category: 'Contact', label: 'Student Mobile', required: true, synonyms: ['student mobile', 'mobile', 'phone', 'phone number', 'contact number', 'student phone'] },
  { key: 'email', category: 'Contact', label: 'Email Address', required: false, synonyms: ['email address', 'email', 'official email', 'student email', 'mail'] },

  // Category 3: Parent Information
  { key: 'fatherName', category: 'Parent', label: "Father's Name", required: true, synonyms: ['father name', "father's name", 'fathers name', 'father'] },
  { key: 'motherName', category: 'Parent', label: "Mother's Name", required: true, synonyms: ['mother name', "mother's name", 'mothers name', 'mother'] },
  { key: 'fatherPhone', category: 'Parent', label: 'Father Mobile', required: true, synonyms: ['father mobile', 'father phone', 'parent contact', 'parent mobile', 'parent phone', "father's mobile"] },
  { key: 'motherPhone', category: 'Parent', label: 'Mother Mobile', required: false, synonyms: ['mother mobile', 'mother phone', "mother's mobile"] },

  // Category 4: Address Information
  { key: 'permanentAddress', category: 'Address', label: 'Permanent Address', required: true, synonyms: ['permanent address', 'address', 'home address'] },
  { key: 'residentialAddress', category: 'Address', label: 'Residential Address', required: false, synonyms: ['residential address', 'current address', 'correspondence address', 'local address'] },
  { key: 'city', category: 'Address', label: 'City', required: true, synonyms: ['city', 'town', 'district'] },
  { key: 'state', category: 'Address', label: 'State', required: true, synonyms: ['state', 'province'] },
  { key: 'pinCode', category: 'Address', label: 'PIN Code', required: true, synonyms: ['pin code', 'pincode', 'pin', 'postal code', 'zip', 'zipcode'] },

  // Category 5: Academic Information
  { key: 'enrollmentNumber', category: 'Academic', label: 'Enrollment Number', required: true, synonyms: ['enrollment no', 'enrollment number', 'enrolment no', 'enrolment number', 'enroll no'] },
  { key: 'registrationNumber', category: 'Academic', label: 'Registration Number', required: true, synonyms: ['registration no', 'registration number', 'reg no', 'registrationno'] },
  { key: 'rollNumber', category: 'Academic', label: 'Roll Number', required: true, synonyms: ['roll no', 'roll number', 'rollno'] },
  { key: 'programme', category: 'Academic', label: 'Programme', required: false, synonyms: ['programme', 'program', 'course', 'degree'] },
  { key: 'department', category: 'Academic', label: 'Department', required: true, synonyms: ['department', 'dept'] },
  { key: 'branch', category: 'Academic', label: 'Branch', required: true, synonyms: ['branch', 'specialization', 'stream'] },
  { key: 'semester', category: 'Academic', label: 'Semester', required: true, synonyms: ['semester', 'sem', 'current semester'] },
  { key: 'section', category: 'Academic', label: 'Section', required: true, synonyms: ['section', 'sec'] },

  // Category 6: Admission Information
  { key: 'admissionNumber', category: 'Admission', label: 'Admission Number', required: true, synonyms: ['admission no', 'admission number', 'admissionno'] },
  { key: 'admissionDate', category: 'Admission', label: 'Admission Date', required: true, synonyms: ['admission date', 'admission date (yyyy-mm-dd)', 'date of admission'] },
  { key: 'academicYear', category: 'Admission', label: 'Academic Year', required: true, synonyms: ['academic year', 'session', 'academic session'] },
  { key: 'enrollmentYear', category: 'Admission', label: 'Enrollment Year', required: false, synonyms: ['enrollment year', 'batch year', 'batch'] }
];

const PROGRAMME_DURATIONS: Record<string,number> = {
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
};

const PROTECTED_IMPORT_KEY_RE = /^(role|roles|permission|permissions|uid|id|status|accountstatus|mustchangepassword|password|temppassword|secret|token|apikey|privatekey|feepaid|adminapproved|academichold|promotionhistory|__proto__|constructor|prototype)$/i;

const BulkImportValidationService = {
  STUDENT_FIELD_SCHEMA,
  PROGRAMME_DURATIONS,

  /**
   * Auto-detects column mapping between uploaded headers and the 7-category canonical schema.
   */
  autoDetectColumnMapping(headers: string[]) {
    const normalizedHeaders = (headers || []).map(h => ({
      raw: String(h),
      norm: String(h).toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
    }));

    const mapping: Record<string,string> = {};
    const usedHeaders = new Set<string>();

    STUDENT_FIELD_SCHEMA.forEach(field => {
      const exact = normalizedHeaders.find(h =>
        !usedHeaders.has(h.raw) && field.synonyms.includes(h.norm)
      );
      if (exact) {
        mapping[field.key] = exact.raw;
        usedHeaders.add(exact.raw);
        return;
      }
      const fuzzy = normalizedHeaders.find(h =>
        !usedHeaders.has(h.raw) && field.synonyms.some(syn => h.norm === syn || (syn.length > 4 && h.norm.includes(syn)))
      );
      if (fuzzy) {
        mapping[field.key] = fuzzy.raw;
        usedHeaders.add(fuzzy.raw);
      } else {
        mapping[field.key] = '';
      }
    });

    const unmappedHeaders = (headers || []).filter(h => !usedHeaders.has(h));
    return { mapping, unmappedHeaders };
  },

  /**
   * Normalizes DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, or Excel numeric serial dates -> YYYY-MM-DD.
   */
  normalizeDateString(val: unknown) {
    if (val === null || val === undefined || val === '') return '';
    if (typeof val === 'number' && window.ExcelImportService) {
      return window.ExcelImportService.formatExcelSerialDate(val);
    }
    const str = String(val).trim();
    if (/^\d{4,5}(\.\d+)?$/.test(str) && Number(str) > 1000 && Number(str) < 100000 && window.ExcelImportService) {
      return window.ExcelImportService.formatExcelSerialDate(Number(str));
    }

    let y, m, d;
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(str)) {
      const parts = str.split(/[-/]/).map(Number);
      [y, m, d] = parts;
    } else if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(str)) {
      const parts = str.split(/[-/]/).map(Number);
      [d, m, y] = parts;
    } else {
      return '';
    }

    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
      return '';
    }
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  },

  /**
   * Sanitizes unmapped columns into safe additionalInfo while blocking privileged or credential keys.
   */
  extractSafeAdditionalInfo(rawRow: DocumentFields, mappedSourceHeadersSet: Set<string>) {
    const info: Record<string,string> = {};
    Object.keys(rawRow || {}).forEach(header => {
      if (header.startsWith('__')) return;
      if (mappedSourceHeadersSet.has(header)) return;
      const cleanKey = String(header).trim().replace(/[^a-zA-Z0-9_ ]/g, '').replace(/\s+/g, '_');
      if (!cleanKey) return;
      const normalizedCheck = cleanKey.replace(/_/g, '');
      if (PROTECTED_IMPORT_KEY_RE.test(cleanKey) || PROTECTED_IMPORT_KEY_RE.test(normalizedCheck)) {
        return;
      }
      const val = rawRow[header] !== undefined && rawRow[header] !== null ? String(rawRow[header]).trim() : '';
      if (val !== '') {
        info[cleanKey] = val.slice(0, 500);
      }
    });
    return info;
  },

  /**
   * Resolves max semester count for a programme name.
   */
  getMaxSemesterForProgramme(programme: string) {
    const key = String(programme || 'B.Tech').trim().toUpperCase();
    return PROGRAMME_DURATIONS[key] || 8;
  },

  /**
   * Loads existing live Firestore identifiers (authorizedUsers, studentPrivateProfiles, faculties, admins, departments)
   * without touching MOCK_DATA.students.
   */
  async _fetchLiveFirestoreContext(dbOverride: CompatDb | null = null) {
    const db = dbOverride || (window.FirebaseService ? window.FirebaseService.db : null);
    const ctx = {
      emails: new Set<string>(),
      regNos: new Set<string>(),
      enrollNos: new Set<string>(),
      admissionNos: new Set<string>(),
      scopedRollKeys: new Set<string>(),
      globalRollNos: new Set<string>(),
      departments: [] as DocumentFields[]
    };

    if (db) {
      try {
        const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
          ? window.firebase.firestore.FieldPath.documentId()
          : '__name__';
        const fetchAllPaged = async (colName: string, pageSize = 250, maxPages = 40) => {
          const docs: QueryDocument[] = [];
          const baseCol = db.collection(colName);
          const supportsCursor = typeof baseCol.orderBy === 'function' && typeof baseCol.startAfter === 'function' && typeof baseCol.limit === 'function';
          let lastDoc: QueryDocument | null = null;
          let truncated = false;
          for (let page = 0; page < maxPages; page++) {
            let query: CompatQuery = baseCol;
            if (supportsCursor) {
              query = query.orderBy(docIdField);
              if (lastDoc) query = query.startAfter(lastDoc);
              query = query.limit(pageSize);
            }
            const snap = await query.get();
            const pageDocs = (snap && Array.isArray(snap.docs)) ? snap.docs : [];
            docs.push(...pageDocs);
            if (!supportsCursor || pageDocs.length < pageSize) {
              return { docs, truncated: false };
            }
            lastDoc = pageDocs[pageDocs.length - 1];
            if (page === maxPages - 1) truncated = true;
          }
          return { docs, truncated };
        };

        const [stuSnap, privSnap, facSnap, admSnap, deptSnap] = await Promise.all([
          fetchAllPaged('authorizedUsers').catch(() => ({ docs: [] as QueryDocument[], truncated: false })),
          fetchAllPaged('studentPrivateProfiles').catch(() => ({ docs: [] as QueryDocument[], truncated: false })),
          fetchAllPaged('faculties').catch(() => ({ docs: [] as QueryDocument[], truncated: false })),
          fetchAllPaged('admins').catch(() => ({ docs: [] as QueryDocument[], truncated: false })),
          fetchAllPaged('departments', 250, 10).catch(() => ({ docs: [] as QueryDocument[], truncated: false }))
        ]);

        if (stuSnap.truncated || privSnap.truncated || facSnap.truncated || admSnap.truncated || deptSnap.truncated) {
          console.warn('[BulkImportValidationService] Live duplicate-check pagination reached safety cap; verify large collections.');
        }

        stuSnap.docs.forEach(doc => {
          const s = doc.data() || {};
          const email = String(doc.id || s.email || '').toLowerCase().trim();
          if (email) ctx.emails.add(email);
          const reg = String(s.registrationNumber || s.registrationNo || '').trim().toUpperCase();
          if (reg) ctx.regNos.add(reg);
          const enroll = String(s.enrollmentNumber || '').trim().toUpperCase();
          if (enroll) ctx.enrollNos.add(enroll);
          const roll = String(s.rollNumber || s.rollNo || '').trim().toUpperCase();
          if (roll) {
            ctx.globalRollNos.add(roll);
            const prog = String(s.programme || 'B.Tech').trim().toUpperCase();
            const dept = String(s.department || '').trim().toLowerCase();
            const sem = String(s.currentSemester || s.semester || '').trim();
            ctx.scopedRollKeys.add(`${prog}|${dept}|${sem}|${roll}`);
          }
          if (s.admissionNumber) ctx.admissionNos.add(String(s.admissionNumber).trim().toUpperCase());
        });

        privSnap.docs.forEach(doc => {
          const p = doc.data() || {};
          if (p.admissionNumber) ctx.admissionNos.add(String(p.admissionNumber).trim().toUpperCase());
        });

        facSnap.docs.forEach(doc => ctx.emails.add(String(doc.id).toLowerCase().trim()));
        admSnap.docs.forEach(doc => ctx.emails.add(String(doc.id).toLowerCase().trim()));
        deptSnap.docs.forEach(doc => {
          const d = doc.data() || {};
          if (d.name) ctx.departments.push({ id: doc.id, name: d.name, code: d.code || '' });
        });
      } catch (err) {
        console.warn('[BulkImportValidationService] Live context fetch notice:', err);
      }
    }

    if (ctx.departments.length === 0 && typeof departmentService !== 'undefined' && departmentService.getDepartments) {
      ctx.departments = departmentService.getDepartments() || [];
    }

    return ctx;
  },

  /**
   * Async 7-Category Student Validation + Live Firestore Duplicate Checking.
   */
  async validateStudentsAsync(rows: DocumentFields[], columnMapping: (Record<string,string>) | null = null, options: DocumentFields = {}) {
    if (!rows || rows.length === 0) return [];

    const headers = Object.keys(rows[0] || {});
    const mappingObj: Record<string,string> = columnMapping || this.autoDetectColumnMapping(headers).mapping;
    const mappedSourceHeadersSet = new Set<string>(Object.values(mappingObj).filter(Boolean));

    const liveCtx = options.liveContext || await this._fetchLiveFirestoreContext(options.db || null);
    const deptNames = liveCtx.departments.map((d: DocumentFields) => String(d.name || '').trim().toLowerCase()).filter(Boolean);

    const fileEmails = new Set<string>();
    const fileRegNos = new Set<string>();
    const fileEnrollNos = new Set<string>();
    const fileAdmissionNos = new Set<string>();
    const fileScopedRolls = new Set<string>();

    return rows.map((rawRow, index) => {
      const getVal = (fieldKey: string) => {
        const srcCol = mappingObj[fieldKey];
        if (!srcCol) return '';
        const v = rawRow[srcCol];
        return v !== undefined && v !== null ? String(v).trim() : '';
      };

      const record: DocumentFields = {
        __originalRowIndex: index + 2,
        __rawRow: rawRow,
        Name: getVal('name'),
        'Roll No': getVal('rollNumber'),
        Department: getVal('department')
      };

      // Verify required fields across categories 1-6
      for (const field of STUDENT_FIELD_SCHEMA) {
        if (field.required) {
          const val = getVal(field.key);
          if (!val) {
            return this._mark(record, 'INVALID', `Missing required ${field.category} field: ${field.label}`);
          }
        }
      }

      const fullName = getVal('name');
      const firstName = getVal('firstName') || fullName.split(/\s+/)[0] || '';
      const dob = this.normalizeDateString(getVal('dob'));
      if (!dob) {
        return this._mark(record, 'INVALID', 'Invalid Date of Birth (use YYYY-MM-DD or valid date).');
      }

      const genderRaw = getVal('gender');
      const genderNorm = genderRaw.toLowerCase();
      if (!['male', 'female', 'other', 'm', 'f', 'prefer not to say'].includes(genderNorm)) {
        return this._mark(record, 'INVALID', `Invalid Gender '${genderRaw}'. Allowed: Male, Female, Other.`);
      }
      const gender = genderNorm === 'm' ? 'Male' : (genderNorm === 'f' ? 'Female' : genderRaw);

      // Contact validation (preserve leading zeros / +)
      const phone = getVal('phone');
      const phoneDigits = phone.replace(/\D/g, '');
      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        return this._mark(record, 'INVALID', `Invalid Student Mobile '${phone}'. Must contain 10-15 digits.`);
      }

      const fatherName = getVal('fatherName');
      const motherName = getVal('motherName');
      const fatherPhone = getVal('fatherPhone');
      const fatherDigits = fatherPhone.replace(/\D/g, '');
      if (fatherDigits.length < 10 || fatherDigits.length > 15) {
        return this._mark(record, 'INVALID', `Invalid Father Mobile '${fatherPhone}'. Must contain 10-15 digits.`);
      }
      const motherPhone = getVal('motherPhone');
      if (motherPhone) {
        const mDigits = motherPhone.replace(/\D/g, '');
        if (mDigits.length < 10 || mDigits.length > 15) {
          return this._mark(record, 'INVALID', `Invalid Mother Mobile '${motherPhone}'. Must contain 10-15 digits.`);
        }
      }

      // Address validation
      const permanentAddress = getVal('permanentAddress');
      const residentialAddress = getVal('residentialAddress') || permanentAddress;
      const city = getVal('city');
      const state = getVal('state');
      const pinCode = getVal('pinCode');
      if (!/^\d{6}$/.test(pinCode)) {
        return this._mark(record, 'INVALID', `Invalid PIN Code '${pinCode}'. Must be 6 digits.`);
      }

      // Academic validation (preserve leading zeros on identifiers)
      const enrollmentNumber = getVal('enrollmentNumber');
      const registrationNumber = getVal('registrationNumber');
      const rollNumber = getVal('rollNumber').toUpperCase();
      const programme = getVal('programme') || 'B.Tech';
      const department = getVal('department');
      const branch = getVal('branch');
      const semesterStr = getVal('semester');
      const semester = parseInt(semesterStr, 10);
      const maxSem = this.getMaxSemesterForProgramme(programme);

      if (deptNames.length > 0 && !deptNames.includes(department.toLowerCase())) {
        return this._mark(record, 'INVALID', `Invalid Department: ${department}`);
      }
      if (isNaN(semester) || semester < 1 || semester > maxSem) {
        return this._mark(record, 'INVALID', `Invalid Semester '${semesterStr}' for ${programme} (must be 1-${maxSem}).`);
      }

      const section = getVal('section').toUpperCase();
      if (!/^[A-Z0-9]{1,4}$/.test(section)) {
        return this._mark(record, 'INVALID', `Invalid Section '${section}'.`);
      }

      // Admission validation
      const admissionNumber = getVal('admissionNumber');
      const admissionDate = this.normalizeDateString(getVal('admissionDate'));
      if (!admissionDate) {
        return this._mark(record, 'INVALID', 'Invalid Admission Date (use YYYY-MM-DD or valid date).');
      }
      const academicYear = getVal('academicYear');
      const enrollmentYear = getVal('enrollmentYear') || admissionDate.slice(0, 4);

      // Email resolution & normalization
      const rawEmail = getVal('email').toLowerCase();
      let officialEmail = '';
      let alternateEmail = '';
      if (rawEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
          return this._mark(record, 'INVALID', `Invalid email format: ${rawEmail}`);
        }
        if (rawEmail.endsWith('@poornima.org')) {
          officialEmail = rawEmail;
        } else {
          alternateEmail = rawEmail;
        }
      }
      if (!officialEmail) {
        officialEmail = (typeof studentService !== 'undefined' && studentService.generateOfficialEmail)
          ? studentService.generateOfficialEmail(firstName, enrollmentYear, department, registrationNumber)
          : '';
      }
      if (!officialEmail || !officialEmail.endsWith('@poornima.org')) {
        return this._mark(record, 'INVALID', 'Could not determine valid @poornima.org official email.');
      }

      record['Generated Email'] = officialEmail;

      // Intra-file duplicates
      const regKey = registrationNumber.toUpperCase();
      const enrollKey = enrollmentNumber.toUpperCase();
      const admKey = admissionNumber.toUpperCase();
      const scopedRollKey = `${programme.toUpperCase()}|${department.toLowerCase()}|${semester}|${rollNumber}`;

      if (fileEmails.has(officialEmail)) return this._mark(record, 'DUPLICATE', `Duplicate Email inside spreadsheet: ${officialEmail}`);
      if (fileRegNos.has(regKey)) return this._mark(record, 'DUPLICATE', `Duplicate Registration No inside spreadsheet: ${registrationNumber}`);
      if (fileEnrollNos.has(enrollKey)) return this._mark(record, 'DUPLICATE', `Duplicate Enrollment No inside spreadsheet: ${enrollmentNumber}`);
      if (fileAdmissionNos.has(admKey)) return this._mark(record, 'DUPLICATE', `Duplicate Admission No inside spreadsheet: ${admissionNumber}`);
      if (fileScopedRolls.has(scopedRollKey)) return this._mark(record, 'DUPLICATE', `Duplicate Roll No in scope inside spreadsheet: ${rollNumber}`);

      fileEmails.add(officialEmail);
      fileRegNos.add(regKey);
      fileEnrollNos.add(enrollKey);
      fileAdmissionNos.add(admKey);
      fileScopedRolls.add(scopedRollKey);

      // Live Firestore duplicates (skip cleanly; NEVER overwrite)
      if (liveCtx.emails.has(officialEmail)) {
        return this._mark(record, 'DUPLICATE', `Email ${officialEmail} already exists in Firestore.`);
      }
      if (liveCtx.regNos.has(regKey)) {
        return this._mark(record, 'DUPLICATE', `Registration No ${registrationNumber} already exists in Firestore.`);
      }
      if (liveCtx.enrollNos.has(enrollKey)) {
        return this._mark(record, 'DUPLICATE', `Enrollment No ${enrollmentNumber} already exists in Firestore.`);
      }
      if (liveCtx.admissionNos.has(admKey)) {
        return this._mark(record, 'DUPLICATE', `Admission No ${admissionNumber} already exists in Firestore.`);
      }
      if (liveCtx.scopedRollKeys.has(scopedRollKey) || liveCtx.globalRollNos.has(rollNumber)) {
        return this._mark(record, 'DUPLICATE', `Roll No ${rollNumber} already exists in Firestore.`);
      }

      // Safe Additional Information
      const additionalInfo = this.extractSafeAdditionalInfo(rawRow, mappedSourceHeadersSet);

      // Roster-safe payload (authorizedUsers/{email}) — NO DOB, Parent PII, or Address!
      record.__rosterPayload = {
        name: fullName,
        firstName,
        email: officialEmail,
        enrollmentNumber,
        registrationNumber,
        registrationNo: registrationNumber,
        rollNumber,
        rollNo: rollNumber,
        programme,
        department,
        branch,
        semester,
        currentSemester: semester,
        section,
        academicYear,
        enrollmentYear: String(enrollmentYear),
        batch: getVal('batch') || academicYear,
        academicHold: false,
        promotionHistory: [],
        status: 'ACTIVE'
      };

      // Restricted Private PII payload (studentPrivateProfiles/{email})
      record.__privatePayload = {
        email: officialEmail,
        name: fullName,
        dob,
        dateOfBirth: dob,
        gender,
        phone,
        alternateEmail,
        fatherName,
        motherName,
        fatherPhone,
        motherPhone,
        permanentAddress,
        residentialAddress,
        city,
        state,
        pinCode,
        admissionNumber,
        admissionDate,
        academicYear,
        additionalInfo
      };

      return this._mark(record, 'VALID', '');
    });
  },

  validateFaculty(rows: DocumentFields[]) {
    if (!rows || rows.length === 0) return [];

    const existingDepts = (typeof departmentService !== 'undefined' && departmentService.getDepartments)
      ? departmentService.getDepartments().map(d => d.name.toLowerCase())
      : [];

    const fileEmpIds = new Set<string>();
    const fileEmails = new Set<string>();

    return rows.map((row, index) => {
      const record: DocumentFields = { ...row, __originalRowIndex: index + 2 };

      const required = ['Employee ID', 'Name', 'First Name', 'Last Name', 'Department'];
      for (const req of required) {
        if (!record[req] || String(record[req]).trim() === '') {
          return this._mark(record, 'INVALID', `Required field missing: ${req}`);
        }
      }

      const empId = String(record['Employee ID']).trim().toUpperCase();
      const department = String(record['Department']).trim();
      const firstName = String(record['First Name']).trim();
      const lastName = String(record['Last Name']).trim();

      if (existingDepts.length > 0 && !existingDepts.includes(department.toLowerCase())) {
        return this._mark(record, 'INVALID', `Invalid Department: ${department}`);
      }

      const email = facultyService.generateOfficialEmail(firstName, lastName);
      if (!email) {
        return this._mark(record, 'INVALID', 'Could not generate official email. Check Name format.');
      }
      record['Generated Email'] = email;

      if (fileEmpIds.has(empId)) return this._mark(record, 'DUPLICATE', 'Duplicate Employee ID inside uploaded file.');
      fileEmpIds.add(empId);

      if (fileEmails.has(email)) return this._mark(record, 'DUPLICATE', 'Duplicate Generated Faculty Email inside uploaded file.');
      fileEmails.add(email);

      if (facultyService.checkEmployeeIdCollision(empId)) {
        return this._mark(record, 'DUPLICATE', `Employee ID ${empId} already exists in Database.`);
      }

      if (facultyService.checkEmailCollision(email)) {
        return this._mark(record, 'DUPLICATE', `Email ${email} already exists in Database.`);
      }

      return this._mark(record, 'VALID', '');
    });
  },

  _mark(record: DocumentFields, status: string, reason: string) {
    record.__importStatus = status;
    record.__importError = reason;
    return record;
  }
};

window.BulkImportValidationService = BulkImportValidationService;

