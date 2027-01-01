import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'
import { openImport } from './BulkImportModal'
import { useRoster } from './useRoster'

const FACULTY_SEARCH_DEBOUNCE_MS = 280
const FACULTY_SEARCH_PAGE_SIZE = 100
const FACULTY_SEARCH_MAX_PAGES = 100

export function normalizeFacultyQuery(query: string): string {
  return String(query || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function matchesFacultyQuery(f: DocumentFields, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true
  const name = normalizeFacultyQuery(String(f.name || ''))
  const employeeId = normalizeFacultyQuery(String(f.employeeId || ''))
  const email = normalizeFacultyQuery(String(f.email || ''))
  return name.includes(normalizedQuery) || employeeId.includes(normalizedQuery) || email.includes(normalizedQuery)
}

export function sortFacultyMatches(list: DocumentFields[]): DocumentFields[] {
  return [...list].sort((a, b) => {
    const byName = String(a.name || '').localeCompare(String(b.name || ''))
    if (byName !== 0) return byName
    return String(a.id || '').localeCompare(String(b.id || ''))
  })
}

function StaffDepartmentField() {
  const [attempt, setAttempt] = useState(0)
  const [departments, setDepartments] = useState<DocumentFields[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')

  useEffect(() => {
    let current = true
    departmentService.getDepartmentsFromFirestore().then(rows => {
      if (!current) return
      const active = rows.filter(row => row.status === 'ACTIVE' && row.name)
      setLoading(false)
      setDepartments(active)
      setStatus(active.length ? '' : 'No active departments available.')
    }).catch(() => {
      if (!current) return
      setLoading(false)
      setStatus('Unable to load departments.')
    })
    return () => { current = false }
  }, [attempt])

  return <>
    <label className="form-label" htmlFor="m-fac-dept">Department *</label>
    <select id="m-fac-dept" required disabled={!departments.length} defaultValue="" className="form-select">
      <option value="" disabled>Select Department ▼</option>
      {departments.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
    </select>
    <span role="status">{loading ? 'Loading departments…' : status}</span>
    {status && !loading && <button type="button" className="btn btn-secondary" onClick={() => {
      setLoading(true)
      setAttempt(value => value + 1)
    }}>Retry</button>}
  </>
}

export function FacultyView() {
  const {rows,setRows,cache,cursor,menu,setMenu,drawer,setDrawer,loading,more,hasMore,error,active,load,toggleActionMenu} = useRoster(async cur=>{
    const page = await facultyService.loadFaculty(cur,50)
    return {...page,rows:page.facultyList || []}
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [searchStatus, setSearchStatus] = useState<{ phase: 'idle' | 'searching' | 'done' | 'error'; scanned: number; message?: string }>({ phase: 'idle', scanned: 0 })
  const searchQueryRef = useRef('')
  const searchPoolRef = useRef<Map<string, DocumentFields>>(new Map())
  const scanCursorRef = useRef<QueryDocument | null>(null)
  const scanCursorReadyRef = useRef(false)
  const scanExhaustedRef = useRef(false)
  const searchSeqRef = useRef(0)
  const debounceRef = useRef<number | undefined>(undefined)
  const sessionUidRef = useRef<string>(authService.getCurrentUser()?.uid || '')
  const prevLoadingRef = useRef(true)

  const clearDebounce = () => {
    if (debounceRef.current !== undefined) {
      window.clearTimeout(debounceRef.current)
      debounceRef.current = undefined
    }
  }

  const resetSearchPool = () => {
    clearDebounce()
    searchSeqRef.current++
    searchPoolRef.current.clear()
    scanCursorRef.current = null
    scanCursorReadyRef.current = false
    scanExhaustedRef.current = false
  }

  const syncCacheIntoPool = () => {
    for (const f of cache.current) {
      const id = String(f.id || f.email || '')
      if (id) searchPoolRef.current.set(id, f)
    }
    if (!scanCursorReadyRef.current) {
      scanCursorRef.current = cursor.current
      scanCursorReadyRef.current = true
      if (!hasMore) scanExhaustedRef.current = true
    }
  }

  const filterPool = (normalizedQuery: string) => {
    const matched: DocumentFields[] = []
    for (const f of searchPoolRef.current.values()) {
      if (matchesFacultyQuery(f, normalizedQuery)) matched.push(f)
    }
    return sortFacultyMatches(matched)
  }

  async function runProgressiveScan(normalizedQuery: string, token: number, uid: string) {
    let pages = 0
    try {
      while (!scanExhaustedRef.current && pages < FACULTY_SEARCH_MAX_PAGES) {
        if (token !== searchSeqRef.current || !active.current || (authService.getCurrentUser()?.uid || '') !== uid) return
        const page = await facultyService.loadFaculty(scanCursorRef.current, FACULTY_SEARCH_PAGE_SIZE)
        if (token !== searchSeqRef.current || !active.current || (authService.getCurrentUser()?.uid || '') !== uid) return
        for (const f of page.facultyList || []) {
          const id = String(f.id || f.email || '')
          if (id) searchPoolRef.current.set(id, f)
        }
        scanCursorRef.current = page.lastDoc || null
        scanCursorReadyRef.current = true
        pages++
        setRows(filterPool(normalizedQuery))
        if (!page.hasMore || !page.lastDoc) {
          scanExhaustedRef.current = true
          break
        }
        setSearchStatus({ phase: 'searching', scanned: searchPoolRef.current.size })
      }
      if (token !== searchSeqRef.current || !active.current) return
      if (!scanExhaustedRef.current && pages >= FACULTY_SEARCH_MAX_PAGES) {
        setSearchStatus({
          phase: 'error',
          scanned: searchPoolRef.current.size,
          message: 'Search paused after scanning 10,000 staff records. Retry to continue scanning.'
        })
        return
      }
      setSearchStatus({ phase: 'done', scanned: searchPoolRef.current.size })
    } catch {
      if (token !== searchSeqRef.current || !active.current) return
      setSearchStatus({
        phase: 'error',
        scanned: searchPoolRef.current.size,
        message: 'Unable to complete staff search. Showing matches from scanned records.'
      })
    }
  }

  function startSearch(rawQuery: string, immediate = false) {
    if (!active.current) return
    const uid = authService.getCurrentUser()?.uid || ''
    if (uid !== sessionUidRef.current) {
      sessionUidRef.current = uid
      resetSearchPool()
    }
    searchQueryRef.current = rawQuery
    setSearchQuery(rawQuery)
    clearDebounce()
    const token = ++searchSeqRef.current
    const q = normalizeFacultyQuery(rawQuery)
    if (!q) {
      setRows(cache.current)
      setSearchStatus({ phase: 'idle', scanned: searchPoolRef.current.size })
      return
    }
    if (loading) {
      setSearchStatus({ phase: 'searching', scanned: searchPoolRef.current.size })
      return
    }
    syncCacheIntoPool()
    setRows(filterPool(q))
    if (scanExhaustedRef.current) {
      setSearchStatus({ phase: 'done', scanned: searchPoolRef.current.size })
      return
    }
    setSearchStatus({ phase: 'searching', scanned: searchPoolRef.current.size })
    if (immediate) {
      void runProgressiveScan(q, token, uid)
    } else {
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = undefined
        void runProgressiveScan(q, token, uid)
      }, FACULTY_SEARCH_DEBOUNCE_MS)
    }
  }

  function retrySearch() {
    const q = normalizeFacultyQuery(searchQueryRef.current)
    if (!q || !active.current) return
    const uid = authService.getCurrentUser()?.uid || ''
    if (uid !== sessionUidRef.current) {
      sessionUidRef.current = uid
      resetSearchPool()
    }
    clearDebounce()
    const token = ++searchSeqRef.current
    setSearchStatus({ phase: 'searching', scanned: searchPoolRef.current.size })
    void runProgressiveScan(q, token, uid)
  }

  function reloadRoster(append = false) {
    if (!append) resetSearchPool()
    void load(append)
  }

  useEffect(() => {
    const wasLoading = prevLoadingRef.current
    prevLoadingRef.current = loading
    if (wasLoading && !loading && error === undefined) {
      const uid = authService.getCurrentUser()?.uid || ''
      if (uid !== sessionUidRef.current) {
        sessionUidRef.current = uid
        resetSearchPool()
      }
      if (normalizeFacultyQuery(searchQueryRef.current)) {
        startSearch(searchQueryRef.current, true)
      }
    }
  }, [loading, error])

  useEffect(() => () => {
    clearDebounce()
    searchSeqRef.current++
    searchPoolRef.current.clear()
  }, [])

  const isSearching = normalizeFacultyQuery(searchQuery) !== ''

  function closeDetailsDrawer(){setDrawer(null)}
  function onSearch(query:string) {
    startSearch(query)
  }

  function openAddModal() {
    const html = (<><form id="add-fac-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-section">
          <div className="form-section-title">Personal Information</div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">First Name *</label>
              <input type="text" id="m-fac-fname" className="form-input" placeholder="e.g. Shivansh" required data-action="FacultyView.updateGeneratedEmail" onInput={() => { updateGeneratedEmail() }} />
            </div>
            <div className="form-group">
              <label className="form-label">Last Name *</label>
              <input type="text" id="m-fac-lname" className="form-input" placeholder="e.g. Jain" required data-action="FacultyView.updateGeneratedEmail" onInput={() => { updateGeneratedEmail() }} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input type="tel" id="m-fac-phone" className="form-input" placeholder="+91 9876543210" />
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Professional Information</div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Employee / Faculty ID *</label>
              <input type="text" id="m-fac-empid" className="form-input" placeholder="e.g. EMP-FAC-103" required />
            </div>
            <div className="form-group">
              <StaffDepartmentField />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Designation *</label>
              <select id="m-fac-designation" defaultValue="" className="form-select" data-action="FacultyView.onDesignationChange" onChange={event => { onDesignationChange(event.currentTarget.value, 'add') }}>
                <option value="" disabled>Select Designation ▼</option>
                <option value="Assistant Professor">Assistant Professor</option>
                <option value="Associate Professor">Associate Professor</option>
                <option value="Professor">Professor</option>
                <option value="Lecturer">Lecturer</option>
                <option value="HOD">HOD</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">System Role *</label>
              <select id="m-fac-role-val" className="form-select">
                <option value="FACULTY">Faculty</option>
                <option value="LIBRARIAN">Librarian</option>
                <option value="LAB_ASSISTANT">Lab Assistant</option>
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Qualification</label>
              <select id="m-fac-qual" defaultValue="" className="form-select">
                <option value="" disabled>Select Qualification ▼</option>
                <option value="B.Tech">B.Tech</option>
                <option value="M.Tech">M.Tech</option>
                <option value="Ph.D.">Ph.D.</option>
                <option value="M.Sc.">M.Sc.</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Specialization</label>
              <select id="m-fac-spec" defaultValue="" className="form-select">
                <option value="" disabled>Select Specialization ▼</option>
                <option value="Computer Networks">Computer Networks</option>
                <option value="Artificial Intelligence">Artificial Intelligence</option>
                <option value="Data Science">Data Science</option>
                <option value="Software Engineering">Software Engineering</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Account Information</div>
          <div className="form-group">
            <label className="form-label">Official Faculty Email (Auto-generated)</label>
            <div style={{position: "relative"}}>
              <Icon name="mail" style={{position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-primary)", width: "16px", height: "16px"}} />
              <input type="email" id="m-fac-email" className="form-input" readOnly placeholder="Will be generated automatically..." style={{paddingLeft: "2.5rem", backgroundColor: "var(--color-app-bg)", fontFamily: "monospace", color: "var(--color-primary)", fontWeight: "600"}} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select id="m-fac-status" className="form-select">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </form></>);

    openReactModal("Add Staff Member", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Staff", className: "btn-primary", onClick: () => saveNewFaculty() }
    ]);
  }

  function updateGeneratedEmail() {
    const fName = field('m-fac-fname') || "";
    const lName = field('m-fac-lname') || "";
    const generated = facultyService.generateOfficialEmail(fName, lName);
    const emailField = document.getElementById('m-fac-email');
    if(emailField instanceof HTMLInputElement) emailField.value = generated;
  }

  function onDesignationChange(designation:string, mode:string) {
    const roleDisplay = mode === 'add' ? document.getElementById('m-fac-role-display') : document.getElementById('m-edit-fac-role-display');
    const roleVal = mode === 'add' ? document.getElementById('m-fac-role-val') : document.getElementById('m-edit-fac-role-val');

    let newRole = 'FACULTY';
    if (designation === 'Librarian') {
      newRole = 'LIBRARIAN';
    } else if (designation === 'Lab Assistant') {
      newRole = 'LAB_ASSISTANT';
    }

    if (roleDisplay instanceof HTMLInputElement) roleDisplay.value = newRole;
    if (roleVal instanceof HTMLSelectElement) roleVal.value = newRole;
  }

  async function saveNewFaculty() {
    if (!active.current) return
    const fname = field('m-fac-fname').trim();
    const lname = field('m-fac-lname').trim();
    const name = fname + (lname ? ' ' + lname : '');
    const selectedRole = field('m-fac-role-val');

    const data = {
      name: name,
      employeeId: field('m-fac-empid'),
      email: field('m-fac-email'),
      phone: field('m-fac-phone'),
      department: field('m-fac-dept'),
      designation: field('m-fac-designation'),
      qualification: field('m-fac-qual'),
      specialization: field('m-fac-spec'),
      status: field('m-fac-status'),
      staffRole: selectedRole
    };

    if (!['FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN'].includes(selectedRole)) {
      UIService.showToast('Select a valid staff role.', 'warning');
      return;
    }
    if(!fname || !lname || !data.department || !data.designation || !data.employeeId) {
      UIService.showToast("Please complete all required fields.", "warning");
      return;
    }

    try {
      const addedFac = await facultyService.addFaculty(data);
      if (!active.current) return
      if (!active.current) return
      UIService.closeModal();
      const roleLabel = AuthorizationService.getRoleDisplayName(selectedRole);
      if (addedFac.tempPassword) {
        const pwdHtml = (<><div style={{textAlign: "center", padding: "1rem"}}>
            <h2 style={{marginBottom: "1rem", color: "var(--color-navy-dark)"}}>Temporary Password</h2>
            <div style={{fontFamily: "monospace", fontSize: "1.5rem", background: "#F1F5F9", padding: "1rem", borderRadius: "8px", fontWeight: "bold", color: "var(--color-primary)", letterSpacing: "2px"}}>
              {addedFac.tempPassword}
            </div>
            <p style={{marginTop: "1rem", color: "var(--color-danger)", fontSize: "0.9rem"}}>The user must change this password after first login.</p>
          </div></>);
        openReactModal(`${roleLabel} Provisioned`, pwdHtml, [
          { text: "Copy & Close", className: "btn-primary", onClick: () => {
            navigator.clipboard.writeText(addedFac.tempPassword);
            UIService.closeModal();
          }}
        ]);
        UIService.showToast(`${roleLabel} added successfully.`, "success");
      } else {
        UIService.showToast(`${roleLabel} added successfully.`, "success");
      }
      reloadRoster(false);
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
    }
  }

  async function openEditModal(docId:string) {
    let fac;
    try {
      fac = await facultyService.getFacultyById(docId);
      if (!active.current) return
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      return;
    }
    if (!fac) {
      UIService.showToast("Faculty member not found.", "danger");
      return;
    }

    const depts = departmentService.getDepartments();

    const html = (<><form id="edit-fac-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input type="text" id="m-edit-fac-name" className="form-input" defaultValue={fac.name || ''} />
        </div>
        <div className="form-group">
          <label className="form-label">System Role</label>
          <select id="m-edit-fac-role-val" defaultValue={fac.role || fac.staffRole || 'FACULTY'} className="form-select">
            {['FACULTY','STUDENT','LIBRARIAN','LAB_ASSISTANT','ADMIN','PROCTOR','HOD','DEAN','REGISTRAR','COE','FINANCE_OFFICER','IT_SUPPORT','MANAGEMENT'].map(r => (<option key={r} value={r}>{r.charAt(0) + r.slice(1).toLowerCase().replace('_', ' ')}</option>))}
          </select>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Employee ID (Read-only)</label>
            <input type="text" className="form-input" defaultValue={fac.employeeId || ''} disabled />
          </div>
          <div className="form-group">
            <label className="form-label">Email (Read-only)</label>
            <input type="text" className="form-input" defaultValue={fac.email || ''} disabled />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department</label>
            <select id="m-edit-fac-dept" defaultValue={fac.department} className="form-select">
              {depts.map(d => (<option key={d.id} value={d.name}>{d.name}</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Designation</label>
            <select id="m-edit-fac-designation" defaultValue={fac.designation} className="form-select" data-action="FacultyView.onDesignationChange" onChange={event => { onDesignationChange(event.currentTarget.value, 'edit') }}>
              {['Assistant Professor','Associate Professor','Professor','Lecturer','HOD','Librarian'].map(d => (<option key={d} value={d}>{d}</option>))}
            </select>
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Qualification</label>
            <select id="m-edit-fac-qual" defaultValue={fac.qualification} className="form-select">
              {['B.Tech','M.Tech','Ph.D.','M.Sc.'].map(q => (<option key={q} value={q}>{q}</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Specialization</label>
            <input type="text" id="m-edit-fac-spec" className="form-input" defaultValue={fac.specialization || ''} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Phone</label>
          <input type="tel" id="m-edit-fac-phone" className="form-input" defaultValue={fac.phone || ''} />
        </div>
        <div className="form-group">
          <label className="form-label">Status</label>
          <select id="m-edit-fac-status" defaultValue={fac.status} className="form-select">
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </form></>);

    openReactModal("Edit Staff Member", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Update Faculty", className: "btn-primary", onClick: async () => {
        try {
          await facultyService.updateFaculty(docId, {
            name: field('m-edit-fac-name').trim(),
            department: field('m-edit-fac-dept'),
            designation: field('m-edit-fac-designation'),
            role: field('m-edit-fac-role-val'),
            qualification: field('m-edit-fac-qual'),
            specialization: field('m-edit-fac-spec'),
            phone: field('m-edit-fac-phone').trim(),
            status: field('m-edit-fac-status')
          });
      if (!active.current) return
          UIService.closeModal();
          UIService.showToast("Staff member updated successfully.", "success");
          reloadRoster(false);
        } catch (e) {
          UIService.showToast((e instanceof Error ? e.message : String(e)), "danger");
        }
      }}
    ]);
  }

  function deleteFaculty(docId:string) {
    UIService.showConfirm("Delete Staff Member?", "Are you sure you want to delete this staff member?", async () => {
      try {
        await facultyService.deleteFaculty(docId);
      if (!active.current) return
        UIService.showToast("Staff member deleted successfully.", "success");
        reloadRoster(false);
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      }
    });
  }

  function openDetailsDrawer(id:string) {
    setMenu(undefined)
    const f = searchPoolRef.current.get(id) || cache.current.find(x => x.id === id);
    if (!f) return;

    const details = (<><div style={{textAlign: "center", marginBottom: "2rem"}}>
        <div style={{width: "80px", height: "80px", borderRadius: "50%", background: "var(--color-accent)", color: "#FFF", fontSize: "2rem", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
          {(f.name || 'U').charAt(0).toUpperCase()}
        </div>
        <h4 style={{fontSize: "1.25rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0"}}>{f.name || 'N/A'}</h4>
        <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)"}}>{f.email || 'N/A'}</div>
      </div>

      <div style={{marginBottom: "2rem"}}>
        <h4 style={{marginBottom: "1rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.5rem"}}>Employment Profile</h4>
        <div className="detail-group"><div className="detail-label">Employee ID</div><div className="detail-value">{f.employeeId || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Department</div><div className="detail-value">{f.department || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Designation</div><div className="detail-value">{f.designation || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">System Role</div><div className="detail-value">{AuthorizationService.getRoleDisplayName(f.role || 'FACULTY')}</div></div>
      </div>

      <div style={{marginBottom: "2rem"}}>
        <h4 style={{marginBottom: "1rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.5rem"}}>Qualifications</h4>
        <div className="detail-group"><div className="detail-label">Highest Degree</div><div className="detail-value">{f.qualification || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Specialization</div><div className="detail-value">{f.specialization || 'N/A'}</div></div>
      </div>

      <div>
        <h4 style={{marginBottom: "1rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.5rem"}}>Contact & Status</h4>
        <div className="detail-group"><div className="detail-label">Phone</div><div className="detail-value">{f.phone || 'N/A'}</div></div>
        <div className="detail-group">
          <div className="detail-label">Account Status</div>
          <div className="detail-value"><span className={`status-badge ${f.status === 'ACTIVE' ? 'present' : 'absent'}`}>{f.status || 'N/A'}</span></div>
        </div>
      </div></>);
    setDrawer(details)
  }



    return (<><div className="page-header">
        <h1>Staff Management</h1>
        <p>Manage faculty, lab assistants, librarians, and department affiliations.</p>
      </div>

      <div className="toolbar">
        <div className="filter-group">
          <input
            type="search"
            className="search-input"
            style={{width: "240px", background: "white"}}
            placeholder="Search faculty name, ID..."
            aria-label="Search faculty"
            value={searchQuery}
            data-action="FacultyView.onSearch"
            onChange={event => { onSearch(event.currentTarget.value) }}
            onKeyDown={event => {
              if (event.key === 'Escape' && searchQuery) {
                event.preventDefault()
                onSearch('')
              }
            }}
          />
          {isSearching && searchStatus.phase === 'searching' && rows.length > 0 ? (
            <span role="status" aria-live="polite" style={{fontSize: "0.82rem", color: "var(--color-text-muted)", fontWeight: 600}}>
              Searching remaining records ({searchStatus.scanned} scanned)...
            </span>
          ) : null}
          {isSearching && searchStatus.phase === 'error' && rows.length > 0 ? (
            <span role="status" aria-live="polite" style={{display: "inline-flex", alignItems: "center", gap: "0.5rem", fontSize: "0.82rem", color: "var(--color-danger)", fontWeight: 600}}>
              <span>{searchStatus.message}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={() => { retrySearch() }}>Retry</button>
            </span>
          ) : null}
        </div>

        <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
          <button className="btn-primary" data-action="FacultyView.openAddModal" onClick={() => { openAddModal() }}>
            <Icon name="user-plus" /> Add New Staff
          </button>
          <button className="btn-secondary" data-action="BulkImportModal.open" onClick={() => { openImport('FACULTY',()=>reloadRoster(false)) }} style={{background: "#F8FAFC", borderColor: "#CBD5E1", color: "var(--color-navy-dark)"}}>
            <Icon name="upload-cloud" /> Import Faculty
          </button>
          <button className="btn-secondary" data-action="ExcelImportService.downloadFacultyTemplate" onClick={() => { ExcelImportService.downloadFacultyTemplate() }} style={{background: "#F8FAFC", borderColor: "#CBD5E1", color: "var(--color-navy-dark)"}}>
            <Icon name="download" /> Download Template
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table" id="faculty-table">
          <thead>
            <tr>
              <th>Employee ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Designation</th>
              <th>Department</th>
              <th>Status</th>
              <th style={{width: "50px"}}></th>
            </tr>
          </thead>
          <tbody id="faculty-table-body">
            {loading ? (<><tr>
            <td colSpan={8} style={{textAlign: "center"}}>
              <div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.5rem"}}>
                <Icon name="loader" className="spin" style={{width: "28px", height: "28px", color: "var(--color-primary)"}} />
                <span style={{color: "var(--color-text-muted)", fontWeight: "600"}}>Loading Staff...</span>
              </div>
            </td>
          </tr></>) : error !== undefined ? (<><tr>
            <td colSpan={8} style={{textAlign: "center"}}>
              <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem"}}>
                <Icon name="alert-circle" style={{width: "32px", height: "32px"}} />
                <div>
                  <strong>Unable to load staff records</strong>
                  <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "0.25rem"}}>{error || "Please check your network connection."}</div>
                </div>
                <button className="btn-primary" data-action="FacultyView.load" onClick={() => { reloadRoster(false) }} style={{marginTop: "0.5rem"}}>
                  <Icon name="refresh-cw" /> Retry
                </button>
              </div>
            </td>
          </tr></>) : rows.length === 0 ? (<><tr><td colSpan={8} style={{textAlign: "center"}}>{isSearching && searchStatus.phase === 'searching' ? (
            <div role="status" aria-live="polite" style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.5rem"}}>
              <Icon name="loader" className="spin" style={{width: "22px", height: "22px", color: "var(--color-primary)"}} />
              <span style={{color: "var(--color-text-muted)", fontWeight: 600}}>Searching all staff records ({searchStatus.scanned} scanned)...</span>
            </div>
          ) : isSearching && searchStatus.phase === 'error' ? (
            <div role="status" aria-live="polite" style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem"}}>
              <span style={{color: "var(--color-danger)", fontWeight: 600}}>{searchStatus.message}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={() => { retrySearch() }}>
                <Icon name="refresh-cw" /> Retry Search
              </button>
            </div>
          ) : 'No staff members found.'}</td></tr></>) : rows.map(f => {
        const roleDisplay = AuthorizationService.getRoleDisplayName(f.role || 'FACULTY');
        const roleBadgeClass = (f.role || 'FACULTY').toLowerCase().replace('_', '-');
        return (<tr key={f.id}>
          <td><strong>{f.employeeId || 'N/A'}</strong></td>
          <td><div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{f.name || 'N/A'}</div></td>
          <td>{f.email || 'N/A'}</td>
          <td><span className={`role-badge ${roleBadgeClass}`} style={{fontSize: "0.7rem", padding: "0.15rem 0.5rem"}}>{roleDisplay}</span></td>
          <td>{f.designation || 'Staff'}</td>
          <td><span className="status-badge active">{f.department || 'N/A'}</span></td>
          <td><span className={`status-badge ${f.status === 'ACTIVE' ? 'present' : 'absent'}`}>{f.status || 'N/A'}</span></td>
          <td>
            <div className="action-menu-container">
              <button type="button" className="btn-icon" aria-label="More actions" title="More actions" data-action="FacultyView.toggleActionMenu" onClick={event => { toggleActionMenu(f.id, event) }}>
                <Icon name="more-vertical" />
              </button>
              <div className={menu === f.id ? "action-menu-dropdown active" : "action-menu-dropdown"} id={`action-menu-${f.id}`}>
                <button className="action-menu-item" data-action="FacultyView.openDetailsDrawer" onClick={() => { openDetailsDrawer(f.id) }}>
                  <Icon name="eye" style={{width: "16px"}} /> View Details
                </button>
                <button className="action-menu-item" data-action="FacultyView.openEditModal" onClick={() => { openEditModal(f.id) }}>
                  <Icon name="edit-2" style={{width: "16px"}} /> Edit Profile
                </button>
                <button className="action-menu-item danger" data-action="FacultyView.deleteFaculty" onClick={() => { deleteFaculty(f.id) }}>
                  <Icon name="trash-2" style={{width: "16px"}} /> Delete Record
                </button>
              </div>
            </div>
          </td>
        </tr>);
      })}
          </tbody>
        </table>
        <div id="faculty-load-more-container" style={{textAlign: "center", padding: "1rem", display: !isSearching && hasMore ? "block" : "none"}}>
          <button id="faculty-load-more-btn" className="btn-secondary" data-action="FacultyView.load" onClick={() => { reloadRoster(true) }}>{more ? (<><Icon name="loader" className="spin" style={{width: "16px", height: "16px"}} /> Loading...</>) : 'Load More'}</button>
        </div>
      </div>


      <div className={drawer ? "drawer-overlay active" : "drawer-overlay"} id="faculty-details-drawer" onClick={event => { if(event.target===event.currentTarget) closeDetailsDrawer() }}>
        <div className="drawer-panel">
          <div className="drawer-header">
            <h3 className="drawer-title">Staff Profile</h3>
            <button type="button" className="btn-close" aria-label="Close staff profile" data-action="FacultyView.closeDetailsDrawer" onClick={() => { closeDetailsDrawer() }}><Icon name="x" aria-hidden="true" /></button>
          </div>
          <div className="drawer-body" id="faculty-details-content">{drawer}
          </div>
          <div className="drawer-footer">
            <button className="btn-secondary" data-action="FacultyView.closeDetailsDrawer" onClick={() => { closeDetailsDrawer() }}>Close</button>
          </div>
        </div>
      </div></>);
}
