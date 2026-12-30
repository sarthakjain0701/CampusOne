/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - LEARNING RESOURCE SERVICE (FIRESTORE)
   With Per-Subject Lazy Loading, Bounded Queries, In-Memory TTL Cache,
   Firebase Storage Upload (Metadata-Only Firestore Docs), & Review Progress
   ========================================================================== */

const LearningResourceService = {
  CACHE_TTL_MS: 5 * 60 * 1000, // 5 minutes
  MAX_FILE_BYTES: 25 * 1024 * 1024, // 25 MB
  _subjectCache: new Map<string, DocumentFields>(),
  _semesterBatchCache: new Map<string, DocumentFields>(),
  _resourceByIdCache: new Map<string, DocumentFields>(),
  _labCache: null as DocumentFields | null,

  get db() {
    return window.FirebaseService ? window.FirebaseService.db : null;
  },

  get storage() {
    if (window.FirebaseService && window.FirebaseService.storage) {
      return window.FirebaseService.storage;
    }
    if (window.firebase && typeof window.firebase.storage === 'function') {
      try {
        return window.firebase.storage();
      } catch (_) {
        return null;
      }
    }
    return null;
  },

  clearCache() {
    this._subjectCache.clear();
    this._semesterBatchCache.clear();
    this._resourceByIdCache.clear();
    this._labCache = null;
  },

  _invalidateCaches(subjectId: string | null = null) {
    if (subjectId) {
      this._subjectCache.delete(subjectId);
    } else {
      this._subjectCache.clear();
    }
    this._semesterBatchCache.clear();
    this._labCache = null;
  },

  _indexResources(list: DocumentFields[]) {
    if (!Array.isArray(list)) return;
    list.forEach(item => {
      if (item && item.id) {
        this._resourceByIdCache.set(item.id, item);
      }
    });
  },

  _sortNewestFirst(list: DocumentFields[]) {
    return (Array.isArray(list) ? list : []).toSorted((a, b) =>
      String((b && b.uploadedAt) || '').localeCompare(String((a && a.uploadedAt) || ''))
    );
  },

  getCachedSubjectResources(subjectId: string) {
    if (!subjectId) return null;
    const entry = this._subjectCache.get(subjectId);
    if (!entry) return null;
    if (Date.now() - entry.fetchedAt > this.CACHE_TTL_MS) {
      this._subjectCache.delete(subjectId);
      return null;
    }
    return entry.items;
  },

  async getAllResources() {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('learningResources').limit(250).get();
      const items = this._sortNewestFirst(snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() })));
      this._indexResources(items);
      return items;
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  async getResourceById(id: string): Promise<DocumentFields | null> {
    if (!id) return null;
    if (this._resourceByIdCache.has(id)) {
      return this._resourceByIdCache.get(id)!;
    }
    if (!this.db) return null;
    try {
      const doc = await this.db.collection('learningResources').doc(id).get();
      if (!doc.exists) return null;
      const item: DocumentFields = { id: doc.id, ...doc.data() };
      this._resourceByIdCache.set(id, item);
      return item;
    } catch (e) {
      console.error(e);
      return null;
    }
  },

  async getSubjectsForStudent(studentId: string) {
    if (typeof subjectService === 'undefined') return [];

    let subjects: DocumentFields[] = [];
    if (subjectService.getSubjectsFromFirestore) {
      subjects = await subjectService.getSubjectsFromFirestore();
    } else {
      subjects = subjectService.getSubjects();
    }

    let student: DocumentFields | null = null;
    if (this.db) {
      try {
        const doc = await this.db.collection('authorizedUsers').doc(studentId).get();
        if (doc.exists) student = { id: doc.id, ...doc.data() };
      } catch (_) {}
      if (!student) {
        try {
          const doc = await this.db.collection('students').doc(studentId).get();
          if (doc.exists) student = { id: doc.id, ...doc.data() };
        } catch (_) {}
      }
    }

    if (student) {
      return subjects.filter(sub =>
        sub.semester === Number(student.semester) ||
        sub.department === student.department ||
        sub.departmentId === student.departmentId
      );
    }
    return subjects;
  },

  /**
   * Lazy-loads resources for a SINGLE subject and caches the result with a 5-min TTL.
   */
  async getResourcesBySubjectLazy(subjectId: string, { forceRefresh = false } = {}) {
    if (!subjectId) return [];
    if (!forceRefresh) {
      const cached = this.getCachedSubjectResources(subjectId);
      if (cached) return cached;
    }
    if (!this.db) return [];

    try {
      const snap = await this.db.collection('learningResources')
        .where('subjectId', '==', subjectId)
        .where('status', '==', 'ACTIVE')
        .get();
      const items = this._sortNewestFirst(snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() })));
      this._subjectCache.set(subjectId, { items, fetchedAt: Date.now() });
      this._indexResources(items);
      return items;
    } catch (e) {
      console.error('Lazy subject resource load error:', e);
      return [];
    }
  },

  async getResourcesBySubject(subjectId: string) {
    return this.getResourcesBySubjectLazy(subjectId);
  },

  /**
   * Loads bounded resources for the given semester subjects using 10-id 'in' chunks + cache.
   */
  async getResourcesForSubjectsLazy(subjectIds: string[] = [], { limitPerChunk = 60, forceRefresh = false } = {}) {
    const cleanIds = Array.from(new Set((Array.isArray(subjectIds) ? subjectIds : []).filter(Boolean))).toSorted();
    if (cleanIds.length === 0) return [];

    const cacheKey = `${cleanIds.join(',')}:${limitPerChunk}`;
    if (!forceRefresh && this._semesterBatchCache.has(cacheKey)) {
      const entry = this._semesterBatchCache.get(cacheKey)!;
      if (Date.now() - entry.fetchedAt <= this.CACHE_TTL_MS) {
        return entry.items;
      }
      this._semesterBatchCache.delete(cacheKey);
    }

    if (!this.db) return [];

    const collected = new Map<string, DocumentFields & { id: string }>();
    for (let i = 0; i < cleanIds.length; i += 10) {
      const chunk = cleanIds.slice(i, i + 10);
      try {
        const snap = await this.db.collection('learningResources')
          .where('subjectId', 'in', chunk)
          .where('status', '==', 'ACTIVE')
          .limit(limitPerChunk)
          .get();
        snap.docs.forEach(d => collected.set(d.id, { id: d.id, ...d.data() }));
      } catch (e) {
        console.error('Error fetching chunk of learning resources:', e);
      }
    }

    const items = this._sortNewestFirst(Array.from(collected.values()));
    this._semesterBatchCache.set(cacheKey, { items, fetchedAt: Date.now() });
    this._indexResources(items);
    return items;
  },

  async getLabResourcesLazy({ forceRefresh = false } = {}) {
    if (!forceRefresh && this._labCache && (Date.now() - this._labCache.fetchedAt <= this.CACHE_TTL_MS)) {
      return this._labCache.items;
    }
    if (!this.db) return [];
    const facultyTypes = ['NOTES', 'BOOK', 'ASSIGNMENT', 'TUTE', 'OTHER', 'VIDEO', 'QUIZ'];
    try {
      const snap = await this.db.collection('learningResources')
        .where('status', '==', 'ACTIVE')
        .limit(150)
        .get();
      const items = this._sortNewestFirst(
        snap.docs
          .map((d): DocumentFields => ({ id: d.id, ...d.data() }))
          .filter(r => !facultyTypes.includes(r.resourceType))
      );
      this._labCache = { items, fetchedAt: Date.now() };
      this._indexResources(items);
      return items;
    } catch (e) {
      console.error('Lazy lab resources load error:', e);
      return [];
    }
  },

  async getResourcesByType(subjectId: string, type: string) {
    const list = subjectId ? await this.getResourcesBySubjectLazy(subjectId) : await this.getAllResources();
    if (!type || type === 'ALL') return list;
    return list.filter((r: DocumentFields) => r.resourceType === type);
  },

  async getFacultyResources(facultyId: string) {
    if (!this.db) return [];
    try {
      const snap = await this.db.collection('learningResources').where('facultyId', '==', facultyId).limit(200).get();
      const items = this._sortNewestFirst(snap.docs.map((d): DocumentFields => ({ id: d.id, ...d.data() })));
      this._indexResources(items);
      return items;
    } catch (e) {
      console.error(e);
      return [];
    }
  },

  // --------------------------------------------------------------------------
  // CLIENT-SIDE LEARNING PROGRESS (NON-SENSITIVE UI PREFERENCE, SCOPED BY UID)
  // --------------------------------------------------------------------------
  _getProgressKey(user: Actor) {
    const key = (user && (user.uid || user.id || user.email)) || 'guest';
    return `campusone_lms_reviewed_${String(key).toLowerCase().trim()}`;
  },

  getReviewedResourceIds(user: Actor) {
    try {
      const raw = window.localStorage.getItem(this._getProgressKey(user));
      if (!raw) return new Set<string>();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set<string>(arr.filter(Boolean)) : new Set<string>();
    } catch (_) {
      return new Set<string>();
    }
  },

  toggleResourceReviewed(resourceId: string, user: Actor, forceState: boolean | null = null) {
    if (!resourceId) return false;
    const set = this.getReviewedResourceIds(user);
    const next = (forceState !== null) ? Boolean(forceState) : !set.has(resourceId);
    if (next) set.add(resourceId);
    else set.delete(resourceId);
    try {
      window.localStorage.setItem(this._getProgressKey(user), JSON.stringify(Array.from(set)));
    } catch (_) {}
    return next;
  },

  // --------------------------------------------------------------------------
  // FIREBASE STORAGE UPLOAD & METADATA-ONLY FIRESTORE GUARD
  // --------------------------------------------------------------------------
  validateMetadataOnlyPayload(resourceData: DocumentFields = {}) {
    if (!resourceData || typeof resourceData !== 'object') {
      throw new Error('Invalid learning resource payload.');
    }
    const urlStr = String(resourceData.fileUrl || resourceData.url || '').trim();
    if (
      resourceData.fileContent !== undefined ||
      resourceData.base64 !== undefined ||
      resourceData.blobData !== undefined ||
      urlStr.startsWith('data:')
    ) {
      throw new Error('File contents must be stored in Firebase Storage or an external HTTPS URL, never directly inside Firestore.');
    }
  },

  async uploadFileToStorage(file: File, { subjectId = 'general', onProgress = null }: {subjectId?:string; onProgress?:((percent:number)=>void) | null} = {}) {
    if (!file) throw new Error('No file selected.');
    if (file.size > this.MAX_FILE_BYTES) {
      throw new Error('File size exceeds the 25MB upload limit.');
    }
    const storage = this.storage;
    if (!storage || typeof storage.ref !== 'function') {
      throw new Error('Firebase Storage is not initialized. Provide an external HTTPS URL or enable Firebase Storage.');
    }

    const safeSubject = String(subjectId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeName = String(file.name || 'resource.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `learning_resources/${safeSubject}/${Date.now()}_${safeName}`;
    const ref = storage.ref().child(storagePath);

    return new Promise<ResourceUpload>((resolve, reject) => {
      const task = ref.put(file);
      task.on(
        'state_changed',
        (snapshot) => {
          if (typeof onProgress === 'function' && snapshot && snapshot.totalBytes > 0) {
            onProgress(Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
          }
        },
        (err) => {
          reject(new Error(`Storage upload failed: ${(err && err.message) || 'Check Firebase Storage rules.'}`, { cause: err }));
        },
        async () => {
          try {
            const downloadUrl = await task.snapshot.ref.getDownloadURL();
            resolve({
              fileUrl: downloadUrl,
              storagePath,
              fileName: file.name || safeName,
              fileSize: file.size || 0,
              mimeType: file.type || 'application/octet-stream'
            });
          } catch (urlErr) {
            reject(new Error(`Could not resolve Storage download URL: ${(urlErr && (urlErr as ServiceFailure).message) || ''}`, { cause: urlErr }));
          }
        }
      );
    });
  },

  async createResource(resourceData: ResourceInput) {
    if (!Validation.isRequired(resourceData.title)) throw new Error("Title is required.");
    if (!Validation.isRequired(resourceData.subjectId)) throw new Error("Subject selection is required.");
    if (!Validation.isRequired(resourceData.resourceType)) throw new Error("Resource type is required.");
    this.validateMetadataOnlyPayload(resourceData);

    if (!this.db) return null;

    const user = (typeof authService !== 'undefined' && authService.getCurrentUser) ? authService.getCurrentUser() : null;
    const nowDate = new Date().toISOString().split('T')[0];

    const newResource = {
      title: resourceData.title.trim(),
      description: resourceData.description ? resourceData.description.trim() : "",
      subjectId: resourceData.subjectId,
      facultyId: resourceData.facultyId || (user && (user.uid || user.id)) || "FAC001",
      uploadedBy: resourceData.uploadedBy || (user && user.email) || "",
      resourceType: resourceData.resourceType,
      fileName: resourceData.fileName || `${resourceData.title.replace(/\s+/g, '_')}.pdf`,
      fileUrl: resourceData.fileUrl || "#",
      storagePath: resourceData.storagePath || "",
      fileSize: Number(resourceData.fileSize || 0),
      mimeType: resourceData.mimeType || "",
      dueDate: resourceData.dueDate || "",
      semester: Number(resourceData.semester) || 2,
      academicYear: window.AcademicYear ? window.AcademicYear.resolve(resourceData.academicYear, "2026-27") : (resourceData.academicYear || "2026-27"),
      status: resourceData.status || "ACTIVE",
      laboratoryName: resourceData.laboratoryName || "",
      department: resourceData.department || "",
      uploadedAt: nowDate,
      updatedAt: nowDate
    };

    try {
      const docRef = await this.db.collection('learningResources').add(newResource);
      const created = { id: docRef.id, ...newResource };
      this._invalidateCaches(newResource.subjectId);
      this._resourceByIdCache.set(created.id, created);
      return created;
    } catch (e) {
      console.error(e);
      throw new Error(((e as ServiceFailure) && (e as ServiceFailure).message) || "Failed to save learning resource metadata.", { cause: e });
    }
  },

  async updateResource(id: string, updatedFields: DocumentFields) {
    this.validateMetadataOnlyPayload(updatedFields);
    const existing = await this.getResourceById(id);
    if (!existing) throw new Error("Learning resource not found.");

    if (updatedFields.status && updatedFields.status !== existing.status) {
      const user = typeof authService !== 'undefined' ? authService.getCurrentUser() : null;
      if (!user || user.role !== 'ADMIN') {
        throw new Error("Access Denied: Only Admin users can modify the Active/Inactive status of Digital Learning resources.");
      }
    }

    if (!this.db) return null;
    try {
      const patch: DocumentFields = {
        ...updatedFields,
        updatedAt: new Date().toISOString().split('T')[0]
      };
      await this.db.collection('learningResources').doc(id).update(patch);
      const merged: DocumentFields = { id, ...existing, ...patch };
      this._invalidateCaches(merged.subjectId || existing.subjectId);
      this._resourceByIdCache.set(id, merged);
      return merged;
    } catch (e) {
      console.error(e);
      return null;
    }
  },

  async deleteResource(id: string) {
    if (!this.db) return false;
    try {
      const existing = await this.getResourceById(id);
      await this.db.collection('learningResources').doc(id).delete();
      this._resourceByIdCache.delete(id);
      this._invalidateCaches(existing ? existing.subjectId : null);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  },

  async searchResources({ query, subjectId, resourceType, semester }: DocumentFields) {
    let list = subjectId && subjectId !== 'ALL'
      ? await this.getResourcesBySubjectLazy(subjectId)
      : await this.getAllResources();

    if (subjectId && subjectId !== 'ALL') {
      list = list.filter((r: DocumentFields) => r.subjectId === subjectId);
    }
    if (resourceType && resourceType !== 'ALL') {
      list = list.filter((r: DocumentFields) => r.resourceType === resourceType);
    }
    if (semester && semester !== 'ALL') {
      list = list.filter((r: DocumentFields) => Number(r.semester) === Number(semester));
    }
    if (query && query.trim() !== '') {
      const q = query.toLowerCase().trim();
      list = list.filter((r: DocumentFields) =>
        String(r.title || '').toLowerCase().includes(q) ||
        String(r.description || '').toLowerCase().includes(q) ||
        String(r.fileName || '').toLowerCase().includes(q)
      );
    }
    return list;
  }
};

window.LearningResourceService = LearningResourceService;

