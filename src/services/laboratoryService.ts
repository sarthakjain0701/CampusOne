class LaboratoryService {
  declare db: CompatDb | null;
  constructor() {
    this.db = null;
  }

  init() {
    if (typeof FirebaseService !== 'undefined') {
      this.db = FirebaseService.db;
    }
  }

  ensureDb() {
    if (!this.db) {
      this.init();
      if (!this.db) {
        throw new Error("LaboratoryService: Firestore database not initialized");
      }
    }
  }

  // A. My Laboratories - get labs assigned to this Lab Assistant
  async getMyLaboratories(userId: string) {
    this.ensureDb();
    try {
      const snapshot = await this.db!.collection('laboratories')
        .where('assistantId', '==', userId)
        .get();

      const labs: DocumentFields[] = [];
      snapshot.forEach(doc => {
        labs.push({ id: doc.id, ...doc.data() });
      });
      return labs;
    } catch (err) {
      console.error("Error fetching laboratories:", err);
      return [];
    }
  }

  // C. Equipment for a laboratory (deterministically paginated)
  async getLabEquipment(labId: string) {
    this.ensureDb();
    try {
      const baseCol = this.db!.collection('laboratories').doc(labId).collection('equipment');
      const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
        ? window.firebase.firestore.FieldPath.documentId()
        : '__name__';
      const supportsCursor = typeof baseCol.orderBy === 'function' && typeof baseCol.startAfter === 'function' && typeof baseCol.limit === 'function';
      const pageSize = 200;
      const maxPages = 20;
      const equipment: DocumentFields[] = [];
      let lastDoc: QueryDocument | null = null;
      for (let page = 0; page < maxPages; page++) {
        let query: CompatQuery = baseCol;
        if (supportsCursor) {
          query = query.orderBy(docIdField);
          if (lastDoc) query = query.startAfter(lastDoc);
          query = query.limit(pageSize);
        }
        const snapshot = await query.get();
        const docs: QueryDocument[] = [];
        snapshot.forEach(doc => docs.push(doc));
        docs.forEach(doc => equipment.push({ id: doc.id, ...doc.data() }));
        if (!supportsCursor || docs.length < pageSize) return equipment;
        lastDoc = docs[docs.length - 1];
      }
      console.warn('[LaboratoryService] Equipment pagination reached safety cap for lab:', labId);
      return equipment;
    } catch (err) {
      console.error("Error fetching equipment:", err);
      return [];
    }
  }

  // F. Lab Instructions (deterministically paginated)
  async getLabInstructions(labId: string) {
    this.ensureDb();
    try {
      const baseCol = this.db!.collection('laboratories').doc(labId).collection('instructions');
      const docIdField = (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldPath && typeof window.firebase.firestore.FieldPath.documentId === 'function')
        ? window.firebase.firestore.FieldPath.documentId()
        : '__name__';
      const supportsCursor = typeof baseCol.orderBy === 'function' && typeof baseCol.startAfter === 'function' && typeof baseCol.limit === 'function';
      const pageSize = 200;
      const maxPages = 20;
      const instructions: DocumentFields[] = [];
      let lastDoc: QueryDocument | null = null;
      for (let page = 0; page < maxPages; page++) {
        let query: CompatQuery = baseCol;
        if (supportsCursor) {
          query = query.orderBy(docIdField);
          if (lastDoc) query = query.startAfter(lastDoc);
          query = query.limit(pageSize);
        }
        const snapshot = await query.get();
        const docs: QueryDocument[] = [];
        snapshot.forEach(doc => docs.push(doc));
        docs.forEach(doc => instructions.push({ id: doc.id, ...doc.data() }));
        if (!supportsCursor || docs.length < pageSize) return instructions;
        lastDoc = docs[docs.length - 1];
      }
      console.warn('[LaboratoryService] Instructions pagination reached safety cap for lab:', labId);
      return instructions;
    } catch (err) {
      console.error("Error fetching instructions:", err);
      return [];
    }
  }

  // Helper for Maintenance (My Reports)
  async getMaintenanceReports(labName: string) {
    this.ensureDb();
    try {
      const snapshot = await this.db!.collection('labProblems')
        .where('laboratoryName', '==', labName)
        .where('reportedByUid', '==', authService.getCurrentUser()!.uid)
        .get();
      const reports: DocumentFields[] = [];
      snapshot.forEach(doc => {
        reports.push({ id: doc.id, ...doc.data() });
      });
      return reports;
    } catch (err) {
      console.error("Error fetching maintenance reports:", err);
      return [];
    }
  }
}

window.LaboratoryService = new LaboratoryService();

