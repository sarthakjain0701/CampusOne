// Structural subset of the CDN Compat API. No runtime SDK imports.
// Untyped Firestore fields can include SDK instances, sentinels and nested
// maps. Match DocumentData at the wire boundary without serializing it.
interface DocumentFields { [field: string]: any }
type Unsubscribe = () => void
interface ServiceFailure { code?: string; message?: string }
interface CompatUser {
  updatePassword(password:string): Promise<void>
  uid: string
  email: string | null
  getIdToken(forceRefresh?: boolean): Promise<string>
  updateProfile(profile: {displayName: string}): Promise<void>
  delete(): Promise<void>
}
interface CompatAuth {
  currentUser: CompatUser | null
  useEmulator(url: string, options: {disableWarnings: boolean}): void
  setPersistence(mode: string): Promise<void>
  onAuthStateChanged(callback: (user: CompatUser | null) => void): Unsubscribe
  signInWithEmailAndPassword(email: string, password: string): Promise<{user: CompatUser}>
  createUserWithEmailAndPassword(email: string, password: string): Promise<{user: CompatUser}>
  sendPasswordResetEmail(email: string): Promise<void>
  signOut(): Promise<void>
}
type CompatDocument = QueryDocument | MissingDocument
interface MissingDocument {
  id: string
  ref: DocumentRef
  exists: false
  data(): undefined
}
interface QueryDocument { id:string; ref:DocumentRef; exists:true; data(): DocumentFields }
interface QueryResult {
  docs: QueryDocument[]
  empty: boolean
  size: number
  forEach(callback: (doc: QueryDocument) => void): void
}
interface CompatQuery {
  where(field: string | object, op: '=='|'!='|'<'|'>'|'<='|'>='|'in'|'not-in'|'array-contains'|'array-contains-any', value: unknown): CompatQuery
  limit(count: number): CompatQuery
  orderBy(field: string | object, direction?: 'asc' | 'desc'): CompatQuery
  startAfter(...values: unknown[]): CompatQuery
  get(options?: {source: 'server'|'cache'|'default'}): Promise<QueryResult>
  onSnapshot(next: (snap: QueryResult) => void, error?: (error: ServiceFailure) => void): Unsubscribe
}
interface CollectionRef extends CompatQuery {
  doc(id?: string): DocumentRef
  add(fields: DocumentFields): Promise<DocumentRef>
}
interface DocumentRef {
  id: string
  path: string
  collection(name: string): CollectionRef
  get(options?: {source: 'server'|'cache'|'default'}): Promise<CompatDocument>
  set(data: DocumentFields, options?: {merge: boolean}): Promise<void>
  update(data: DocumentFields): Promise<void>
  delete(): Promise<void>
  onSnapshot(next: (snap: CompatDocument) => void, error?: (error: ServiceFailure) => void): Unsubscribe
}
interface CompatWrites {
  set(ref: DocumentRef, fields: DocumentFields, options?: {merge: boolean}): this
  update(ref: DocumentRef, fields: DocumentFields): this
  delete(ref: DocumentRef): this
}
interface CompatTransaction extends CompatWrites { get(ref: DocumentRef): Promise<CompatDocument> }
interface CompatBatch extends CompatWrites { commit(): Promise<void> }
interface CompatDb {
  useEmulator(host: string, port: number): void
  collection(name: string): CollectionRef
  batch(): CompatBatch
  runTransaction<T>(run: (tx: CompatTransaction) => Promise<T>): Promise<T>
}
interface StorageRef {
  child(path: string): StorageRef
  getDownloadURL(): Promise<string>
  delete(): Promise<void>
  put(file: File): {on(event: 'state_changed', next: (snap: {bytesTransferred: number; totalBytes: number}) => void,
    error: (e: Error) => void, complete: () => void): Unsubscribe; snapshot: {ref: StorageRef}}
}
interface CompatStorage { ref(path?: string): StorageRef }
interface CompatApp { options: Record<string, string>; auth(): CompatAuth; delete(): Promise<void> }
interface CompatSDK {
  apps: CompatApp[]
  initializeApp(config: Record<string,string>, name?: string): CompatApp
  app(): CompatApp
  auth: { (): CompatAuth; Auth: {Persistence: {LOCAL: string}} }
  firestore: { (): CompatDb; FieldValue: {serverTimestamp(): object}; FieldPath: {documentId(): object} }
  storage(): CompatStorage
  messaging(): {
    getToken(options: {vapidKey: string; serviceWorkerRegistration: ServiceWorkerRegistration}): Promise<string>
    onMessage(callback: (payload: DocumentFields) => void): Unsubscribe
  }
}
declare const firebase: CompatSDK
