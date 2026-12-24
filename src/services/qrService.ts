/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - QR SERVICE (FIRESTORE-BACKED)
   Centralized QR Code Generation, Parsing & Identification Service
   With Data Minimization Guard for Scanning Operations
   ========================================================================== */

const QRService = {
  _getDb() {
    return (window.FirebaseService && window.FirebaseService.db) ? window.FirebaseService.db : null;
  },

  /**
   * Synchronous QR derivation for an already-resolved student profile or ID string.
   * Format: PAMS|STUDENT|<unique-registration-or-roll-token>
   */
  generateStudentQR(studentOrId: string | DocumentFields) {
    if (studentOrId && typeof studentOrId === 'object') {
      if (studentOrId.qrIdentifier) return studentOrId.qrIdentifier;
      const regToken = studentOrId.registrationNumber || studentOrId.registrationNo || studentOrId.rollNumber || studentOrId.rollNo || studentOrId.id || `REG-${Date.now()}`;
      return `PAMS|STUDENT|${regToken}`;
    }
    const students = (typeof DataStore !== 'undefined' && DataStore.get) ? (DataStore.get('STUDENTS') || []) : [];
    const student = students.find(s => s.id === studentOrId || s.studentId === studentOrId || s.email === studentOrId);
    if (!student) return `PAMS|STUDENT|${studentOrId || 'UNKNOWN'}`;
    if (student.qrIdentifier) return student.qrIdentifier;
    const regToken = student.registrationNumber || student.rollNo || student.rollNumber || student.id;
    return `PAMS|STUDENT|${regToken}`;
  },

  /**
   * Generates/persists a Student QR identifier in Firestore authorizedUsers.
   */
  async generateStudentQRAsync(emailOrId: string) {
    const db = this._getDb();
    if (!db || !emailOrId) return this.generateStudentQR(emailOrId);

    const key = String(emailOrId).toLowerCase().trim();
    const docRef = db.collection('authorizedUsers').doc(key);
    const doc = await docRef.get();
    if (!doc.exists) return `PAMS|STUDENT|UNKNOWN_${key}`;

    const student = doc.data();
    if (student.qrIdentifier) return student.qrIdentifier;

    const regToken = student.registrationNumber || student.registrationNo || student.rollNumber || student.rollNo || key;
    const qrString = `PAMS|STUDENT|${regToken}`;
    await docRef.update({ qrIdentifier: qrString, qrStatus: student.qrStatus || 'ACTIVE' });
    return qrString;
  },

  /**
   * Synchronous QR derivation for an already-resolved faculty profile or ID string.
   * Format: PAMS|FACULTY|<unique-faculty-id-or-employee-token>
   */
  generateFacultyQR(facultyOrId: string | DocumentFields) {
    if (facultyOrId && typeof facultyOrId === 'object') {
      if (facultyOrId.qrIdentifier) return facultyOrId.qrIdentifier;
      const empToken = facultyOrId.employeeNumber || facultyOrId.employeeId || facultyOrId.id || `FAC-${Date.now()}`;
      return `PAMS|FACULTY|${empToken}`;
    }
    const facultyList = (typeof DataStore !== 'undefined' && DataStore.get) ? (DataStore.get('FACULTY') || []) : [];
    const fac = facultyList.find(f => f.id === facultyOrId || f.employeeId === facultyOrId || f.email === facultyOrId);
    if (!fac) return `PAMS|FACULTY|${facultyOrId || 'UNKNOWN'}`;
    if (fac.qrIdentifier) return fac.qrIdentifier;
    const empToken = fac.employeeNumber || fac.employeeId || fac.id;
    return `PAMS|FACULTY|${empToken}`;
  },

  /**
   * Validates if a QR code string adheres to PAMS format:
   * PAMS|<STUDENT|FACULTY>|<TOKEN>
   */
  validateQRCode(qrData: string) {
    if (!qrData || typeof qrData !== 'string') {
      return { isValid: false, error: 'Empty or invalid QR format.' };
    }

    const parts = qrData.trim().split('|');
    if (parts.length !== 3 || parts[0] !== 'PAMS') {
      return { isValid: false, error: 'This QR code is not recognized by Poornima Attendance System.' };
    }

    const type = parts[1].toUpperCase();
    if (type !== 'STUDENT' && type !== 'FACULTY') {
      return { isValid: false, error: 'Invalid user type in QR token.' };
    }

    return {
      isValid: true,
      type: type,
      identifier: parts[2]
    };
  },

  /**
   * Asynchronous Firestore-backed QR identification with Data Minimization Guard.
   */
  async identifyUserAsync(qrData: string) {
    const validation = this.validateQRCode(qrData);
    if (!validation.isValid) {
      return {
        success: false,
        status: 'INVALID',
        error: validation.error || 'This QR code is not recognized by Poornima Attendance System.'
      };
    }

    const db = this._getDb();
    if (!db) {
      return this.identifyUser(qrData);
    }

    const { type, identifier } = validation;
    const trimmedRaw = qrData.trim();

    if (type === 'STUDENT') {
      let matched: DocumentFields | null = null;
      const byQr = await db.collection('authorizedUsers').where('qrIdentifier', '==', trimmedRaw).limit(1).get();
      if (!byQr.empty) matched = { id: byQr.docs[0].id, ...byQr.docs[0].data() };

      if (!matched) {
        const byReg = await db.collection('authorizedUsers').where('registrationNumber', '==', identifier!.trim()).limit(1).get();
        if (!byReg.empty) matched = { id: byReg.docs[0].id, ...byReg.docs[0].data() };
      }
      if (!matched) {
        const byRoll = await db.collection('authorizedUsers').where('rollNumber', '==', identifier!.trim().toUpperCase()).limit(1).get();
        if (!byRoll.empty) matched = { id: byRoll.docs[0].id, ...byRoll.docs[0].data() };
      }

      if (!matched) {
        return { success: false, status: 'NOT_FOUND', error: 'No student found matching this QR code.' };
      }

      const minimizedStudent = {
        id: matched.id,
        name: matched.name,
        registrationNumber: matched.registrationNumber || matched.registrationNo || matched.rollNumber,
        rollNumber: matched.rollNumber || matched.rollNo,
        department: matched.department || '',
        semester: matched.currentSemester || matched.semester || 1,
        section: matched.section || 'A',
        batch: matched.batch || matched.enrollmentYear || '',
        qrStatus: matched.qrStatus || 'ACTIVE',
        status: matched.status || 'ACTIVE'
      };

      if (matched.status === 'INACTIVE' || matched.qrStatus === 'INACTIVE') {
        return {
          success: false,
          status: 'INACTIVE',
          type: 'STUDENT',
          user: minimizedStudent,
          error: 'This Digital ID is currently inactive.'
        };
      }
      return { success: true, status: 'ACTIVE', type: 'STUDENT', user: minimizedStudent };
    }

    if (type === 'FACULTY') {
      let matched: DocumentFields | null = null;
      const byQr = await db.collection('faculties').where('qrIdentifier', '==', trimmedRaw).limit(1).get();
      if (!byQr.empty) matched = { id: byQr.docs[0].id, ...byQr.docs[0].data() };
      if (!matched) {
        const byEmp = await db.collection('faculties').where('employeeId', '==', identifier!.trim()).limit(1).get();
        if (!byEmp.empty) matched = { id: byEmp.docs[0].id, ...byEmp.docs[0].data() };
      }

      if (!matched) {
        return { success: false, status: 'NOT_FOUND', error: 'No faculty member found matching this QR code.' };
      }

      const minimizedFaculty = {
        id: matched.id,
        name: matched.name,
        employeeId: matched.employeeId || matched.employeeNumber,
        department: matched.department || '',
        designation: matched.designation || 'Faculty',
        qrStatus: matched.qrStatus || 'ACTIVE',
        status: matched.status || 'ACTIVE'
      };

      if (matched.status === 'INACTIVE' || matched.qrStatus === 'INACTIVE') {
        return {
          success: false,
          status: 'INACTIVE',
          type: 'FACULTY',
          user: minimizedFaculty,
          error: 'This Digital ID is currently inactive.'
        };
      }
      return { success: true, status: 'ACTIVE', type: 'FACULTY', user: minimizedFaculty };
    }

    return { success: false, status: 'INVALID', error: 'Unrecognized QR code.' };
  },

  /**
   * Synchronous fallback identification for in-memory legacy callers.
   */
  identifyUser(qrData: string) {
    const validation = this.validateQRCode(qrData);
    if (!validation.isValid) {
      return {
        success: false,
        status: 'INVALID',
        error: validation.error || 'This QR code is not recognized by Poornima Attendance System.'
      };
    }

    const { type, identifier } = validation;
    const cleanId = identifier!.trim().toLowerCase();

    if (type === 'STUDENT') {
      const students = (typeof DataStore !== 'undefined' && DataStore.get) ? (DataStore.get('STUDENTS') || []) : [];
      const student = students.find(s =>
        (s.qrIdentifier && s.qrIdentifier.toLowerCase() === qrData.trim().toLowerCase()) ||
        (s.registrationNumber && s.registrationNumber.toLowerCase() === cleanId) ||
        (s.rollNumber && s.rollNumber.toLowerCase() === cleanId) ||
        (s.rollNo && s.rollNo.toLowerCase() === cleanId) ||
        (s.id && s.id.toLowerCase() === cleanId)
      );

      if (!student) {
        return { success: false, status: 'NOT_FOUND', error: 'No student found matching this QR code.' };
      }

      const minimizedStudent = {
        id: student.id,
        name: student.name,
        registrationNumber: student.registrationNumber || student.rollNumber,
        rollNumber: student.rollNumber,
        department: student.department || '',
        semester: student.currentSemester || student.semester || 1,
        section: student.section || 'A',
        batch: student.batch || student.enrollmentYear || '',
        qrStatus: student.qrStatus || 'ACTIVE',
        status: student.status || 'ACTIVE'
      };

      if (student.status === 'INACTIVE' || student.qrStatus === 'INACTIVE') {
        return { success: false, status: 'INACTIVE', type: 'STUDENT', user: minimizedStudent, error: 'This Digital ID is currently inactive.' };
      }
      return { success: true, status: 'ACTIVE', type: 'STUDENT', user: minimizedStudent };
    }

    if (type === 'FACULTY') {
      const facultyList = (typeof DataStore !== 'undefined' && DataStore.get) ? (DataStore.get('FACULTY') || []) : [];
      const fac = facultyList.find(f =>
        (f.qrIdentifier && f.qrIdentifier.toLowerCase() === qrData.trim().toLowerCase()) ||
        (f.employeeNumber && f.employeeNumber.toLowerCase() === cleanId) ||
        (f.employeeId && f.employeeId.toLowerCase() === cleanId) ||
        (f.id && f.id.toLowerCase() === cleanId)
      );

      if (!fac) {
        return { success: false, status: 'NOT_FOUND', error: 'No faculty member found matching this QR code.' };
      }

      const minimizedFaculty = {
        id: fac.id,
        name: fac.name,
        employeeId: fac.employeeId || fac.employeeNumber,
        department: fac.department || '',
        designation: fac.designation || 'Faculty',
        qrStatus: fac.qrStatus || 'ACTIVE',
        status: fac.status || 'ACTIVE'
      };

      if (fac.status === 'INACTIVE' || fac.qrStatus === 'INACTIVE') {
        return { success: false, status: 'INACTIVE', type: 'FACULTY', user: minimizedFaculty, error: 'This Digital ID is currently inactive.' };
      }
      return { success: true, status: 'ACTIVE', type: 'FACULTY', user: minimizedFaculty };
    }

    return { success: false, status: 'INVALID', error: 'Unrecognized QR code.' };
  },

  async regenerateQR(userId: string, role = 'STUDENT') {
    const newSeq = String(Date.now()).slice(-6);
    const db = this._getDb();
    const docKey = String(userId || '').toLowerCase().trim();
    const year = new Date().getFullYear();

    if (role === 'STUDENT') {
      const newToken = `PAMS|STUDENT|REG-${year}-${newSeq}`;
      if (db && docKey) {
        await db.collection('authorizedUsers').doc(docKey).update({ qrIdentifier: newToken, qrStatus: 'ACTIVE' });
      }
      if (window.notificationService && window.notificationService.createNotification) {
        window.notificationService.createNotification({
          title: 'Digital ID Updated',
          message: 'Your Digital ID QR Code has been regenerated by administration.',
          recipientId: docKey || userId,
          recipientEmail: docKey,
          recipientRole: 'STUDENT',
          type: 'INFO',
          category: 'DIGITAL_ID',
          relatedModule: 'digital-id'
        }).catch(() => {});
      }
      return newToken;
    }

    const newToken = `PAMS|FACULTY|EMP-FAC-${newSeq}`;
    if (db && docKey) {
      await db.collection('faculties').doc(docKey).update({ qrIdentifier: newToken, qrStatus: 'ACTIVE' });
    }
    if (window.notificationService && window.notificationService.createNotification) {
      window.notificationService.createNotification({
        title: 'Digital ID Updated',
        message: 'Your Digital ID QR Code has been regenerated by administration.',
        recipientId: docKey || userId,
        recipientEmail: docKey,
        recipientRole: role,
        type: 'INFO',
        category: 'DIGITAL_ID',
        relatedModule: 'digital-id'
      }).catch(() => {});
    }
    return newToken;
  }
};

window.QRService = QRService;

