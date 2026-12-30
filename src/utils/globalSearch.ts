// Phase 3D (F10): Unified role- and workspace-scoped advanced global search utility.
// Spark-plan compatible: debounced, bounded Firestore prefix queries (normalized lowercase fields
// with legacy Title/UPPERCASE fallback), TTL cache scoped by uid+role+workspace,
// monotonic request token for stale-response rejection, and zero paid search dependencies.
// Note: Firestore supports prefix queries only (no full-text inverted search index).

export interface GlobalSearchResultItem {
  id: string
  label: string
  subtitle?: string
  category: string
  route?: string
  action?: () => void
  keywords?: string
}

export interface GlobalSearchContext {
  uid: string
  role: string
  workspace?: string | null
  localItems: GlobalSearchResultItem[]
}

interface CacheEntry {
  fetchedAt: number
  results: GlobalSearchResultItem[]
}

const CACHE_TTL_MS = 2 * 60 * 1000
const MIN_REMOTE_QUERY_LEN = 2
const MAX_REMOTE_PER_SOURCE = 5

const cache = new Map<string, CacheEntry>()
let currentRequestToken = 0

export function normalizeSearchText(raw: string): string {
  return String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function clearGlobalSearchCache(): void {
  cache.clear()
  currentRequestToken++
}

export function nextSearchRequestToken(): number {
  currentRequestToken += 1
  return currentRequestToken
}

export function isLatestSearchToken(token: number): boolean {
  return token === currentRequestToken
}

function toTitlePrefix(q: string): string {
  const t = q.trim()
  if (!t) return ''
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function filterLocalSearchItems(
  items: GlobalSearchResultItem[],
  rawQuery: string,
  limit = 10
): GlobalSearchResultItem[] {
  const q = normalizeSearchText(rawQuery)
  if (!q) return []
  return items
    .filter(item => {
      const hay = normalizeSearchText(
        [item.label, item.category, item.subtitle || '', item.keywords || '', item.route || ''].join(' ')
      )
      return hay.includes(q)
    })
    .slice(0, limit)
}

function makeCacheKey(ctx: GlobalSearchContext, normalizedQuery: string): string {
  return `${ctx.uid}:${ctx.role}:${ctx.workspace || ''}:${normalizedQuery}`
}

async function queryPrefix(
  db: CompatDb,
  collection: string,
  field: string,
  prefix: string,
  limitCount: number
): Promise<DocumentFields[]> {
  if (!prefix) return []
  try {
    const snap = await db.collection(collection)
      .where(field, '>=', prefix)
      .where(field, '<=', prefix + '\uf8ff')
      .limit(limitCount)
      .get()
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
  } catch {
    return []
  }
}

async function queryPrefixVariants(
  db: CompatDb,
  collection: string,
  normalizedField: string,
  legacyField: string,
  normalizedQuery: string,
  limitCount: number
): Promise<DocumentFields[]> {
  const titlePrefix = toTitlePrefix(normalizedQuery)
  const upperPrefix = normalizedQuery.toUpperCase()
  const queries: Promise<DocumentFields[]>[] = [
    queryPrefix(db, collection, normalizedField, normalizedQuery, limitCount),
    queryPrefix(db, collection, legacyField, titlePrefix, limitCount)
  ]
  if (upperPrefix !== titlePrefix) {
    queries.push(queryPrefix(db, collection, legacyField, upperPrefix, limitCount))
  }
  const batches = await Promise.all(queries)
  const deduped = new Map<string, DocumentFields>()
  for (const list of batches) {
    for (const row of list) {
      if (row && row.id && !deduped.has(String(row.id))) {
        deduped.set(String(row.id), row)
        if (deduped.size >= limitCount) break
      }
    }
    if (deduped.size >= limitCount) break
  }
  return Array.from(deduped.values())
}

export async function runRoleScopedRemoteSearch(
  rawQuery: string,
  ctx: GlobalSearchContext
): Promise<GlobalSearchResultItem[]> {
  const normalized = normalizeSearchText(rawQuery)
  if (!ctx.uid || !ctx.role || normalized.length < MIN_REMOTE_QUERY_LEN) return []

  const key = makeCacheKey(ctx, normalized)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.fetchedAt <= CACHE_TTL_MS) {
    return hit.results
  }

  const db = (typeof window !== 'undefined' && window.FirebaseService && window.FirebaseService.db)
    ? window.FirebaseService.db
    : null
  if (!db) return []

  const role = ctx.role.toUpperCase()
  const titlePrefix = toTitlePrefix(normalized)
  const results: GlobalSearchResultItem[] = []
  const tasks: Promise<void>[] = []

  // Library books (title + ISBN prefix): readable by all authenticated roles.
  if (['ADMIN', 'LIBRARIAN', 'FACULTY', 'STUDENT', 'LAB_ASSISTANT'].includes(role)) {
    tasks.push((async () => {
      const lim = role === 'LIBRARIAN' ? 8 : MAX_REMOTE_PER_SOURCE
      const seen = new Set<string>()
      const addBook = (b: DocumentFields) => {
        const id = String(b?.id || '')
        if (!id || seen.has(id)) return
        seen.add(id)
        results.push({
          id: `book-${id}`,
          label: String(b.title || 'Untitled Book'),
          subtitle: [b.author, b.isbn ? `ISBN ${b.isbn}` : ''].filter(Boolean).join(' · ') || undefined,
          category: 'Library Books',
          route: (role === 'ADMIN' || role === 'LIBRARIAN') ? 'library-books' : 'library'
        })
      }
      if (typeof LibraryService !== 'undefined' && typeof LibraryService.searchBooks === 'function') {
        try {
          const books = await LibraryService.searchBooks(titlePrefix, lim)
          books.forEach(addBook)
        } catch { /* non-fatal */ }
      }
      const extraBooks = await queryPrefixVariants(db, 'libraryBooks', 'titleLower', 'title', normalized, lim)
      extraBooks.forEach(addBook)
      if (/^[0-9x-]+$/i.test(normalized)) {
        const byIsbn = await queryPrefix(db, 'libraryBooks', 'isbn', normalized.toUpperCase(), lim)
        byIsbn.forEach(addBook)
      }
    })())
  }

  // Students roster (name + enrollment/roll number prefix): ADMIN, FACULTY, LIBRARIAN only.
  if (['ADMIN', 'FACULTY', 'LIBRARIAN'].includes(role)) {
    tasks.push((async () => {
      const seen = new Set<string>()
      const [byName, byEnroll, byRoll] = await Promise.all([
        queryPrefixVariants(db, 'authorizedUsers', 'nameLower', 'name', normalized, MAX_REMOTE_PER_SOURCE),
        queryPrefixVariants(db, 'authorizedUsers', 'enrollmentNumberLower', 'enrollmentNumber', normalized, MAX_REMOTE_PER_SOURCE),
        queryPrefixVariants(db, 'authorizedUsers', 'rollNumberLower', 'rollNumber', normalized, MAX_REMOTE_PER_SOURCE)
      ])
      for (const s of [...byName, ...byEnroll, ...byRoll]) {
        const id = String(s?.id || '')
        if (!id || seen.has(id) || String(s.role || 'STUDENT').toUpperCase() !== 'STUDENT') continue
        seen.add(id)
        results.push({
          id: `student-${id}`,
          label: String(s.name || id),
          subtitle: String(s.enrollmentNumber || s.rollNumber || s.rollNo || s.department || s.email || ''),
          category: role === 'LIBRARIAN' ? 'Library Members' : 'Students',
          route: role === 'LIBRARIAN' ? 'library-members' : (role === 'ADMIN' ? 'students' : 'attendance-history')
        })
        if (seen.size >= MAX_REMOTE_PER_SOURCE) break
      }
    })())
  }

  // Faculty roster: ADMIN & LIBRARIAN.
  if (['ADMIN', 'LIBRARIAN'].includes(role)) {
    tasks.push((async () => {
      const faculty = await queryPrefixVariants(db, 'faculties', 'nameLower', 'name', normalized, MAX_REMOTE_PER_SOURCE)
      faculty.forEach(f => {
        results.push({
          id: `faculty-${f.id}`,
          label: String(f.name || f.id),
          subtitle: String(f.department || f.employeeId || f.role || ''),
          category: role === 'LIBRARIAN' ? 'Library Members' : 'Faculty',
          route: role === 'LIBRARIAN' ? 'library-members' : 'faculty'
        })
      })
    })())
  }

  // Subjects / Courses: readable by all authenticated roles.
  if (['ADMIN', 'FACULTY', 'STUDENT'].includes(role)) {
    tasks.push((async () => {
      const seen = new Set<string>()
      const [byName, byCode] = await Promise.all([
        queryPrefixVariants(db, 'subjects', 'nameLower', 'name', normalized, MAX_REMOTE_PER_SOURCE),
        queryPrefixVariants(db, 'subjects', 'codeLower', 'code', normalized, MAX_REMOTE_PER_SOURCE)
      ])
      for (const sub of [...byName, ...byCode]) {
        const id = String(sub?.id || '')
        if (!id || seen.has(id)) continue
        seen.add(id)
        results.push({
          id: `subject-${id}`,
          label: String(sub.name || sub.code || id),
          subtitle: sub.code ? String(sub.code) : undefined,
          category: role === 'STUDENT' ? 'Courses' : 'Subjects',
          route: role === 'ADMIN' ? 'subjects' : 'digital-learning'
        })
        if (seen.size >= MAX_REMOTE_PER_SOURCE) break
      }
    })())
  }

  // Assignments (active learningResources of type ASSIGNMENT): ADMIN, FACULTY, STUDENT.
  if (['ADMIN', 'FACULTY', 'STUDENT'].includes(role)) {
    tasks.push((async () => {
      const rows = await queryPrefixVariants(db, 'learningResources', 'titleLower', 'title', normalized, MAX_REMOTE_PER_SOURCE * 2)
      let added = 0
      for (const r of rows) {
        if (String(r.resourceType || '').toUpperCase() !== 'ASSIGNMENT') continue
        if (role === 'STUDENT' && String(r.status || '').toUpperCase() !== 'ACTIVE') continue
        results.push({
          id: `assignment-${r.id}`,
          label: String(r.title || 'Assignment'),
          subtitle: r.dueDate ? `Due ${String(r.dueDate)}` : undefined,
          category: 'Assignments',
          route: 'digital-learning'
        })
        added++
        if (added >= MAX_REMOTE_PER_SOURCE) break
      }
    })())
  }

  // Laboratories: ADMIN, LAB_ASSISTANT, FACULTY only.
  if (['ADMIN', 'LAB_ASSISTANT', 'FACULTY'].includes(role)) {
    tasks.push((async () => {
      const labs = await queryPrefixVariants(db, 'laboratories', 'nameLower', 'name', normalized, MAX_REMOTE_PER_SOURCE)
      labs.forEach(lab => {
        results.push({
          id: `lab-${lab.id}`,
          label: String(lab.name || lab.id),
          subtitle: lab.department ? String(lab.department) : undefined,
          category: 'Laboratories',
          route: 'laboratory'
        })
      })
    })())
  }

  await Promise.all(tasks)
  cache.set(key, { fetchedAt: Date.now(), results })
  return results
}

export function mergeSearchResults(
  localResults: GlobalSearchResultItem[],
  remoteResults: GlobalSearchResultItem[],
  maxTotal = 18
): GlobalSearchResultItem[] {
  const seen = new Set<string>()
  const merged: GlobalSearchResultItem[] = []
  for (const item of [...localResults, ...remoteResults]) {
    const dedupeKey = `${item.category}:${item.id}:${normalizeSearchText(item.label)}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    merged.push(item)
    if (merged.length >= maxTotal) break
  }
  return merged
}
