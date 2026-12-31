import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'

export function MidTermMarksView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
  // View State (Zero heavy initial data load!)
  searchRegistrationNo: '',
  searchedStudent: null as DocumentFields|null,
  searchPerformed: false,

  // Class Filter State
  selectedYear: 'ALL',
  selectedDepartment: 'ALL',
  selectedSemester: 'ALL',
  selectedStudentSemester: null as string|null,
  selectedSection: 'ALL',
  selectedAssessment: '',
  selectedSubject: 'ALL',
  filterStudentsResult: null as DocumentFields|null,

  // Selected Active Student Marks State
  selectedStudentForMarks: null as DocumentFields|null,
  selectedStudentMarksList: [] as DocumentFields[],
  isLoadingMarks: false,
  loading: true,
  departments: [] as DocumentFields[],
  classes: [] as DocumentFields[],
  subjects: [] as DocumentFields[],
  students: [] as DocumentFields[],
  marksData: [] as DocumentFields[],
  myStudent:null as DocumentFields|null,allowed:new Set<string>(),query:0,reset:0,saving:false,
  studentIdentityError: null as string|null,
  studentLoadError: null as string|null,
  }))
  useLayoutEffect(()=>{
    // The original router renders this search-first page without invoking
    // its optional preload. Keep the explicit hook without adding mount reads.
    state.active=true
    let pending:Promise<void>|undefined
    preloadStudentMarks=()=>{
      if(!state.active || !state.loading)return
      return pending ??= fetchData()
    }
    return ()=>{preloadStudentMarks=undefined;state.active=false;state.query++}
  },[state])

  function renderDynamicViewport(){if(state.active)refresh()}
  async function loadMarks(student:DocumentFields){
    const request=++state.query
    const actor=authService.getCurrentUser()
    if(!actor)return
    try{
      const marks:DocumentFields[]=await midTermMarksService.getMarksForStudent(student.id)
      const allowed=new Set<string>()
      await Promise.all(marks.map(async mark=>{
        if(await midTermMarksService.isFacultyAuthorized(actor,mark.subjectId,student.classId))allowed.add(mark.subjectId)
      }))
      if(state.active && request===state.query && state.selectedStudentForMarks===student){
        state.selectedStudentMarksList=marks
        state.allowed=allowed
      }
    }finally{
      if(state.active && request===state.query){state.isLoadingMarks=false;refresh()}
    }
  }
  async function fetchData() {
    try {
      const user = authService.getCurrentUser();
      if(!user)return;

      if (user.role === 'STUDENT') {
        state.loading = true;
        state.myStudent = null;
        state.marksData = [];
        state.studentIdentityError = null;
        state.studentLoadError = null;
        if(state.active)refresh();

        const userEmail = String(user.email || '').trim().toLowerCase();
        const userUid = String(user.uid || '').trim();
        if (!userEmail && !userUid) {
          state.studentIdentityError = 'Your account identity could not be verified. Please sign out and sign in again.';
          state.loading = false;
          if(state.active)refresh();
          return;
        }

        let student: DocumentFields | null = null;
        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          student = await studentService.resolveStudentProfile(user);
        }
        if (!student && typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
          const loadedStudents = await studentService.getStudentsFromFirestore();
          state.students = Array.isArray(loadedStudents) ? loadedStudents : [];
          const matches = state.students.filter(s =>
            (userEmail && String(s.email || '').trim().toLowerCase() === userEmail) ||
            (userUid && (String(s.userId || s.uid || '').trim() === userUid || String(s.id || '').trim() === userUid))
          );
          if (matches.length === 1) {
            student = matches[0];
          } else if (matches.length > 1) {
            state.studentIdentityError = 'Multiple student profiles matched your account. Please contact administration to resolve this conflict.';
          }
        }

        if (!student) {
          if (!state.studentIdentityError) {
            state.studentIdentityError = 'Your student profile could not be resolved. Marks are unavailable until your profile is verified.';
          }
          state.myStudent = null;
          state.marksData = [];
          state.loading = false;
          if(state.active)refresh();
          return;
        }

        state.myStudent = student;
        if (state.selectedStudentSemester === null) {
          state.selectedStudentSemester = String((student.currentSemester || student.semester) || 'ALL');
        }
        state.marksData = await midTermMarksService.getMarksForStudent(student.id);
        state.loading = false;
        if(state.active)refresh();
        return;
      }

      if (typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore) {
        state.departments = await departmentService.getDepartmentsFromFirestore();
      } else {
        state.departments = [];
      }

      if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
        state.classes = await classService.getClassesFromFirestore();
      } else {
        state.classes = [];
      }

      if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
        state.subjects = await subjectService.getSubjectsFromFirestore();
      } else {
        state.subjects = [];
      }

      if (typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
        state.students = await studentService.getStudentsFromFirestore();
      } else {
        state.students = [];
      }

      state.loading = false;
      if(state.active)refresh();
    } catch (err) {
      console.error(err);
      if (authService.getCurrentUser()?.role === 'STUDENT') {
        state.myStudent = null;
        state.marksData = [];
        state.studentLoadError = 'Unable to load your mid-term marks right now. Please try again.';
      }
      state.loading = false;
      if(state.active)refresh();
    }
  }

  function selectStudentSemester(sem:string) {
    state.selectedStudentSemester = sem || 'ALL';
    if(state.active)refresh();
  }

  // =========================================================================
  // STUDENT ROLE VIEW (READ ONLY SELF MARKS)
  // =========================================================================
  function renderStudentSelfView(user:SessionUser & {id?:string}) {
    if (state.loading) {
      return (<><div className="page-header">
          <div>
            <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Mid-Term Marks</h1>
            <p style={{color: "var(--color-text-muted)", margin: "0"}}>Loading your mid-term examination performance...</p>
          </div>
        </div></>);
    }

    const student = state.myStudent;
    if (state.studentIdentityError || state.studentLoadError || !student) {
      const msg = state.studentIdentityError || state.studentLoadError || 'Your student profile could not be verified. Marks are unavailable.';
      return (<><div className="page-header">
          <div>
            <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Mid-Term Marks</h1>
            <p style={{color: "var(--color-text-muted)", margin: "0"}}>View your mid-term examination performance.</p>
          </div>
        </div>
        <div className="card" role="alert" style={{textAlign: "center", padding: "3rem 2rem", marginTop: "1rem", borderColor: "#FECACA"}}>
          <Icon name="alert-circle" style={{width: "44px", height: "44px", color: "var(--color-danger)", marginBottom: "0.75rem"}} />
          <h3 style={{fontSize: "1.2rem", fontWeight: "700", color: "#991B1B", marginBottom: "0.5rem"}}>Mid-Term Marks Unavailable</h3>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", maxWidth: "460px", margin: "0 auto 1.25rem"}}>{msg}</p>
          <button type="button" className="btn-primary" onClick={() => { void fetchData() }}>Retry</button>
        </div></>);
    }

    const marks = state.marksData || [];
    const allPublished = marks.filter(m => m.status === 'PUBLISHED');
    const curSem = student ? Number(student.currentSemester || student.semester || 0) : 0;
    const selSem = state.selectedStudentSemester || (curSem ? String(curSem) : 'ALL');

    const semSet = new Set<number>();
    if (curSem > 0) {
      for (let i = 1; i <= curSem; i++) semSet.add(i);
    }
    allPublished.forEach(m => {
      if (m.semester !== undefined && m.semester !== null && m.semester !== '') semSet.add(Number(m.semester));
    });
    const sortedSems = Array.from(semSet).toSorted((a, b) => a - b);
    const hasUntagged = allPublished.some(m => m.semester === undefined || m.semester === null || m.semester === '');

    const published = allPublished.filter(m => {
      if (selSem === 'ALL') return true;
      if (selSem === 'LEGACY') return m.semester === undefined || m.semester === null || m.semester === '';
      return Number(m.semester) === Number(selSem);
    });

    const isHistorical = curSem > 0 && selSem !== 'ALL' && selSem !== 'LEGACY' && Number(selSem) < curSem;
    const semesterSelectorHtml = (<><select value={selSem} className="form-control" aria-label="Filter mid-term marks by semester" data-action="MidTermMarksView.selectStudentSemester" onChange={event => { selectStudentSemester(event.currentTarget.value) }} style={{minWidth: "165px", fontWeight: "600"}}>
        {sortedSems.map(s => (<option key={s} value={s}>Semester {s}{s === curSem ? ' (Current)' : ''}</option>))}
        <option value="ALL">All Semesters</option>
        {hasUntagged ? (<><option value="LEGACY">Legacy / Unspecified</option></>) : ''}
      </select></>);

    if (published.length === 0) {
      return (<><div className="page-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem"}}>
          <div>
            <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Mid-Term Marks</h1>
            <p style={{color: "var(--color-text-muted)", margin: "0"}}>View your mid-term examination performance.</p>
          </div>
          {semesterSelectorHtml}
        </div>
        <div className="card" style={{textAlign: "center", padding: "3.5rem 2rem", marginTop: "1rem"}}>
          <Icon name="file-spreadsheet" style={{width: "48px", height: "48px", strokeWidth: "1.5", color: "#94A3B8", marginBottom: "1rem"}} />
          <h3 style={{fontSize: "1.25rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>Mid-Term Marks Not Published</h3>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", maxWidth: "420px", margin: "0 auto"}}>No published mid-term evaluation marks found for this semester selection.</p>
        </div></>);
    }

    let totalMax = 0;
    let totalObt = 0;

    const rows = published.map(m => {
      totalMax += m.maxMarks;
      totalObt += m.obtainedMarks;
      return (<tr key={m.id} style={{borderBottom: "1px solid #F1F5F9"}}>
          <td style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>{m.subjectName} ({m.subjectCode})</td>
          <td style={{fontWeight: "600", color: "#475569"}}>{m.examName || 'Mid-Term 1'}</td>
          <td style={{textAlign: "center", fontWeight: "700", color: "#2563EB"}}>{m.obtainedMarks} / {m.maxMarks}</td>
        </tr>);
    });

    const percentage = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(2) : 0;

    return (<><div className="page-header" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>MID-TERM MARKS</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Academic Session: <strong>{student ? (student.academicYear || student.academicSession || (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '—') : ((window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '—')}</strong> | Viewing: <strong>{selSem === 'ALL' ? 'All Semesters' : (selSem === 'LEGACY' ? 'Legacy Records' : `Semester ${selSem}`)}</strong>
            {isHistorical ? (<><span className="status-badge active" style={{marginLeft: "6px"}}>Historical (Read-Only)</span></>) : ''}
          </p>
        </div>
        {semesterSelectorHtml}
      </div>

      <div className="card" style={{maxWidth: "800px", margin: "0 auto", padding: "2rem"}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #E2E8F0", paddingBottom: "1rem", marginBottom: "1.5rem"}}>
          <div>
            <h2 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>{student ? student.name : user.name}</h2>
            <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "0.2rem"}}>
              Registration No.: <strong>{student ? student.registrationNumber || student.rollNumber : 'N/A'}</strong> | Section: <strong>{student ? student.section : 'A'}</strong>
            </div>
          </div>
          <span className="status-badge active" style={{fontSize: "0.8rem", fontWeight: "700"}}>Read Only</span>
        </div>

        <div className="table-responsive">
          <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
            <thead>
              <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                <th style={{textAlign: "left"}}>Subject</th>
                <th style={{textAlign: "left"}}>Exam</th>
                <th style={{textAlign: "center"}}>Marks</th>
              </tr>
            </thead>
            <tbody>
              {rows}
            </tbody>
            <tfoot>
              <tr style={{background: "#F8FAFC", borderTop: "2px solid #CBD5E1", fontWeight: "800"}}>
                <td colSpan={2} style={{textAlign: "right", color: "var(--color-navy-dark)"}}>TOTAL SCORE</td>
                <td style={{textAlign: "center", color: "#2563EB", fontSize: "1.05rem"}}>{totalObt} / {totalMax} ({percentage}%)</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div></>);
  }

  // =========================================================================
  // FACULTY & ADMIN HYBRID MANAGEMENT VIEW (LAZY-LOADING & IMMEDIATE RENDER)
  // =========================================================================
  function renderHybridManagementView(user:SessionUser) {
    const departments = state.departments.length > 0 ? state.departments : (typeof departmentService !== 'undefined' ? departmentService.getDepartments() : []);
    const subjects:DocumentFields[] = state.subjects.length > 0 ? state.subjects : (typeof subjectService !== 'undefined' && subjectService.getSubjects ? subjectService.getSubjects() : []);

    // Distinct Enrollment Years / Batches
    const enrollmentYears = ['2025', '2026', '2024'];

    return (<><div className="page-header" style={{marginBottom: "1.5rem"}}>
        <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0", display: "flex", alignItems: "center", gap: "0.6rem"}}>
          <Icon name="file-spreadsheet" style={{color: "var(--color-primary)", width: "28px", height: "28px"}} /> MID-TERM MARKS
        </h1>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
          Search students and manage mid-term academic marks.
        </p>
      </div>


      <div className="card" style={{marginBottom: "1.5rem", padding: "1.5rem", background: "#FFFFFF", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"}}>


        <div style={{marginBottom: "1.75rem"}}>
          <h2 style={{fontSize: "1rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.75rem 0", display: "flex", alignItems: "center", gap: "0.5rem", textTransform: "uppercase", letterSpacing: "0.5px"}}>
            <Icon name="search" style={{width: "18px", height: "18px", color: "var(--color-primary)"}} /> Quick Student Search
          </h2>

          <div style={{display: "flex", gap: "0.75rem", maxWidth: "600px", flexWrap: "wrap"}}>
            <input
              type="text"
              key={state.reset} id="mtm-quick-reg-input"
              className="form-control"
              placeholder="Enter Registration Number (e.g. 2025CSSIDHANT)"
              defaultValue={state.searchRegistrationNo}
              data-action="MidTermMarksView.executeQuickSearch" onKeyDown={event => { if(!event.nativeEvent.isComposing && event.key==='Enter') executeQuickSearch() }}
              style={{flex: "1", fontWeight: "600", fontSize: "0.9rem"}}
             />
            <button
              className="btn-primary"
              data-action="MidTermMarksView.executeQuickSearch" onClick={() => { executeQuickSearch() }}
              style={{padding: "0.6rem 1.4rem", fontWeight: "700", display: "flex", alignItems: "center", gap: "0.4rem"}}
            >
              <Icon name="search" style={{width: "16px", height: "16px"}} /> Search
            </button>
          </div>
        </div>


        <div style={{display: "flex", alignItems: "center", textAlign: "center", margin: "1.5rem 0", color: "var(--color-text-muted)", fontSize: "0.8rem", fontWeight: "800", textTransform: "uppercase", letterSpacing: "1px"}}>
          <div style={{flex: "1", borderBottom: "1px solid #E2E8F0"}}></div>
          <span style={{padding: "0 1rem", background: "#FFFFFF"}}>OR</span>
          <div style={{flex: "1", borderBottom: "1px solid #E2E8F0"}}></div>
        </div>


        <div>
          <h2 style={{fontSize: "1rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.75rem 0", display: "flex", alignItems: "center", gap: "0.5rem", textTransform: "uppercase", letterSpacing: "0.5px"}}>
            <Icon name="users" style={{width: "18px", height: "18px", color: "var(--color-secondary)"}} /> Find Students By Class
          </h2>

          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.85rem", marginBottom: "1rem"}}>

            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Enrollment Year</label>
              <select key={state.reset} defaultValue={state.selectedYear} id="mtm-filter-year" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterYearChange" onChange={event => { onFilterYearChange(event.currentTarget.value) }}>
                <option value="ALL">All Years</option>
                {enrollmentYears.map(y => (<option key={y} value={y}>{y}</option>))}
              </select>
            </div>


            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Department</label>
              <select key={state.reset} defaultValue={state.selectedDepartment} id="mtm-filter-dept" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterDeptChange" onChange={event => { onFilterDeptChange(event.currentTarget.value) }}>
                <option value="ALL">All Departments</option>
                {departments.map(d => (<option key={d.id} value={d.id}>{d.code || d.name}</option>))}
              </select>
            </div>


            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Semester</label>
              <select key={state.reset} defaultValue={state.selectedSemester} id="mtm-filter-sem" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterSemChange" onChange={event => { onFilterSemChange(event.currentTarget.value) }}>
                <option value="ALL">All Semesters</option>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
              </select>
            </div>


            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Section</label>
              <select key={state.reset} defaultValue={state.selectedSection} id="mtm-filter-sec" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterSecChange" onChange={event => { onFilterSecChange(event.currentTarget.value) }}>
                <option value="ALL">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>


            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Assessment / Mid Term</label>
              <select key={state.reset} defaultValue={state.selectedAssessment} id="mtm-filter-assessment" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterAssessmentChange" onChange={event => { onFilterAssessmentChange(event.currentTarget.value) }}>
                <option value="">Select Assessment</option>
                <option value="Mid-Term 1">Mid Term 1</option>
                <option value="Mid-Term 2">Mid Term 2</option>
                <option value="OBT">OBT</option>
              </select>
            </div>


            <div>
              <label className="form-label" style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Subject</label>
              <select key={state.reset} defaultValue={state.selectedSubject} id="mtm-filter-subject" className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="MidTermMarksView.onFilterSubjectChange" onChange={event => { onFilterSubjectChange(event.currentTarget.value) }}>
                <option value="ALL">All Subjects</option>
                {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
              </select>
            </div>
          </div>

          <div style={{display: "flex", gap: "0.75rem", flexWrap: "wrap"}}>
            <button className="btn-primary" data-action="MidTermMarksView.executeClassFilter" onClick={() => { executeClassFilter() }} style={{padding: "0.55rem 1.25rem", fontWeight: "700"}}>
              <Icon name="filter" style={{width: "16px", height: "16px"}} /> Find Students
            </button>

            <button className="btn-secondary" data-action="MidTermMarksView.clearAllFilters" onClick={() => { clearAllFilters() }} style={{padding: "0.55rem 1.25rem", fontWeight: "700", color: "var(--color-danger)", borderColor: "#FECDD3"}}>
              <Icon name="x-circle" style={{width: "16px", height: "16px"}} /> Clear Filters
            </button>
          </div>
        </div>
      </div>


      <div id="mtm-dynamic-container">
        {renderDynamicContent(user)}
      </div></>);
  }

  /**
   * Renders Content based on Active User State (Quick Search, Class List, or Marks View)
   */
  function renderDynamicContent(user:SessionUser) {
    // 1. MARKS PANEL VIEW FOR A SELECTED STUDENT
    if (state.selectedStudentForMarks) {
      return renderStudentMarksPanel(state.selectedStudentForMarks, user);
    }

    // 2. QUICK REGISTRATION SEARCH RESULT
    if (state.searchPerformed) {
      if (state.searchedStudent) {
        if (state.searchedStudent.isUnauthorized) {
          const message=state.searchedStudent.message ?? 'You are not authorized to access this academic record.';return (<><div className="card" style={{padding: "3.5rem 2rem", textAlign: "center", background: "#FFFFFF", border: "1px solid #FECACA", boxShadow: "0 4px 6px -1px rgba(239,68,68,0.1)", margin: "1.5rem 0"}}>
        <div style={{width: "60px", height: "60px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem auto"}}>
          <Icon name="shield-alert" style={{width: "32px", height: "32px"}} />
        </div>
        <h2 style={{fontSize: "1.4rem", fontWeight: "800", color: "#991B1B", margin: "0 0 0.5rem 0"}}>Access Denied</h2>
        <p style={{color: "#475569", fontSize: "0.95rem", maxWidth: "480px", margin: "0 auto 1.5rem auto"}}>
          {message}
        </p>
        <button className="btn-secondary" data-action="window.history.back" onClick={() => { window.history.back(); if(state.active)refresh(); }} style={{fontWeight: "700"}}>
          <Icon name="arrow-left" style={{width: "16px", height: "16px", display: "inline"}} /> Go Back
        </button>
      </div></>);
        }
        return renderQuickSearchResultCard(state.searchedStudent);
      } else {
        return (<><div className="card" style={{padding: "2.5rem", textAlign: "center"}}>
            <div style={{width: "48px", height: "48px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
              <Icon name="user-x" style={{width: "24px", height: "24px"}} />
            </div>
            <h3 style={{fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>No Student Found</h3>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", maxWidth: "420px", margin: "0 auto 1.25rem auto"}}>
              No student record found with registration number: <strong>{state.searchRegistrationNo}</strong>
            </p>
            <button className="btn-secondary btn-sm" data-action="MidTermMarksView.clearAllFilters" onClick={() => { clearAllFilters() }} style={{fontWeight: "700"}}>
              <Icon name="rotate-ccw" style={{width: "14px", height: "14px", display: "inline"}} /> Try Again
            </button>
          </div></>);
      }
    }

    // 3. BULK ENTRY OR CLASS-WISE FILTER STUDENT TABLE RESULT
    if (state.filterStudentsResult) {
      if (state.selectedSubject !== 'ALL' && state.selectedAssessment) {
        return renderBulkMarksTable(state.filterStudentsResult, user);
      }
      return renderClassStudentTable(state.filterStudentsResult, user);
    }

    // 4. INITIAL EMPTY GUIDANCE STATE (NO UNNECESSARY PRE-LOADED DATA)
    return (<><div className="card" style={{padding: "3.5rem 1.5rem", textAlign: "center", background: "#FAFAFA", border: "2px dashed #E2E8F0"}}>
        <Icon name="search" style={{width: "54px", height: "54px", strokeWidth: "1.5", color: "#94A3B8", marginBottom: "1rem"}} />
        <h3 style={{fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>Search Student or Select Class Filters</h3>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", maxWidth: "480px", margin: "0 auto"}}>
          Enter a Registration Number above for direct student lookup, or choose class parameters and click <strong>Find Students</strong> to manage mid-term academic marks.
        </p>
      </div></>);
  }

  /**
   * QUICK REGISTRATION SEARCH CARD RESULT
   */
  function renderQuickSearchResultCard(student:DocumentFields) {
    return (<><div className="card" style={{padding: "1.75rem", borderLeft: "5px solid #3B82F6", background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)"}}>
        <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1rem"}}>
          <div style={{display: "flex", alignItems: "center", gap: "0.5rem", color: "#1D4ED8", fontWeight: "800", fontSize: "0.95rem"}}>
            <Icon name="check-circle-2" style={{width: "20px", height: "20px"}} /> ✓ Student Found
          </div>
          <span className="status-badge active" style={{fontWeight: "700"}}>Active Record</span>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem", background: "#FFFFFF", padding: "1.25rem", borderRadius: "10px", border: "1px solid #E2E8F0"}}>
          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase"}}>Student Name</div>
            <div style={{fontSize: "1.1rem", fontWeight: "800", color: "var(--color-navy-dark)", marginTop: "0.2rem"}}>{student.name}</div>
          </div>

          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase"}}>Registration No.</div>
            <div style={{fontSize: "1.05rem", fontFamily: "monospace", fontWeight: "800", color: "#2563EB", marginTop: "0.2rem"}}>{student.registrationNumber || student.rollNumber}</div>
          </div>

          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase"}}>Department</div>
            <div style={{fontSize: "0.95rem", fontWeight: "700", color: "#334155", marginTop: "0.2rem"}}>{student.department || 'CSE'}</div>
          </div>

          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase"}}>Semester & Section</div>
            <div style={{fontSize: "0.95rem", fontWeight: "700", color: "#334155", marginTop: "0.2rem"}}>Sem {student.semester || 2} — Sec {student.section || 'A'}</div>
          </div>
        </div>

        <div>
          <button
            className="btn-primary"
            data-action="MidTermMarksView.viewStudentMarks" onClick={() => { viewStudentMarks(student.id) }}
            style={{padding: "0.65rem 1.5rem", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "0.5rem", boxShadow: "0 4px 6px -1px rgba(37,99,235,0.25)"}}
          >
            <Icon name="eye" style={{width: "18px", height: "18px"}} /> View Mid-Term Marks
          </button>
        </div>
      </div></>);
  }

  /**
   * CLASS-WISE PAGINATED STUDENT TABLE RESULT
   */
  function renderClassStudentTable(data:DocumentFields, _user:SessionUser) {
    const deptObj = state.departments.find(d => d.id === state.selectedDepartment || d.code === state.selectedDepartment);
    const deptName = deptObj ? deptObj.code : (state.selectedDepartment !== 'ALL' ? state.selectedDepartment : 'CSE');

    return (<><div className="card" style={{padding: "0", overflow: "hidden", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"}}>
        <div style={{padding: "1.25rem", background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem"}}>
          <h3 style={{fontSize: "1.05rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>
            {deptName} — Semester {state.selectedSemester !== 'ALL' ? state.selectedSemester : '2'} — Section {state.selectedSection !== 'ALL' ? state.selectedSection : 'A'}
          </h3>
          <span style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-primary)"}}>Found {data.totalRecords} Student{data.totalRecords !== 1 ? 's' : ''}</span>
        </div>

        {data.items.length === 0 ? (<><div style={{padding: "3rem", textAlign: "center"}}>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem"}}>No students found matching the selected class criteria.</p>
            <button className="btn-secondary btn-sm" data-action="MidTermMarksView.clearAllFilters" onClick={() => { clearAllFilters() }} style={{marginTop: "0.5rem", fontWeight: "700"}}>
              Clear Filters
            </button>
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr style={{background: "#FFFFFF", borderBottom: "2px solid #E2E8F0"}}>
                  <th style={{textAlign: "left", padding: "0.85rem 1.25rem"}}>Registration No.</th>
                  <th style={{textAlign: "left", padding: "0.85rem 1.25rem"}}>Student Name</th>
                  <th style={{textAlign: "center", padding: "0.85rem 1.25rem"}}>Section</th>
                  <th style={{textAlign: "center", padding: "0.85rem 1.25rem"}}>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((s:DocumentFields) => (<tr key={s.id} style={{borderBottom: "1px solid #F1F5F9"}}>
                    <td style={{fontWeight: "800", fontFamily: "monospace", color: "#2563EB", padding: "0.85rem 1.25rem"}}>
                      {s.registrationNumber || s.rollNumber}
                    </td>
                    <td style={{fontWeight: "700", color: "var(--color-navy-dark)", padding: "0.85rem 1.25rem"}}>
                      {s.name}
                    </td>
                    <td style={{textAlign: "center", fontWeight: "700", color: "#475569", padding: "0.85rem 1.25rem"}}>
                      {s.section || 'A'}
                    </td>
                    <td style={{textAlign: "center", padding: "0.85rem 1.25rem"}}>
                      <button
                        className="btn-secondary btn-sm"
                        data-action="MidTermMarksView.viewStudentMarks" onClick={() => { viewStudentMarks(s.id) }}
                        style={{fontWeight: "700", padding: "0.35rem 0.85rem", color: "#2563EB", borderColor: "#BFDBFE"}}
                      >
                        <Icon name="eye" style={{width: "14px", height: "14px", display: "inline"}} /> View
                      </button>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>


          <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1rem 1.25rem", background: "#F8FAFC", borderTop: "1px solid #E2E8F0", flexWrap: "wrap", gap: "1rem"}}>
            <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", fontWeight: "600"}}>
              Showing <strong>{data.startIndex}–{data.endIndex}</strong> of <strong>{data.totalRecords}</strong> students
            </div>

            <div style={{display: "flex", gap: "0.3rem"}}>
              <button
                className="btn-secondary btn-sm"
                disabled={data.currentPage <= 1}
                data-action="MidTermMarksView.goToPage" onClick={() => { goToPage(data.currentPage - 1) }}
                style={{padding: "0.3rem 0.6rem", fontSize: "0.8rem"}}
              >
                ← Previous
              </button>

              {Array(data.totalPages).fill(0).map((_, idx) => {
                const pNum = idx + 1;
                return (<button key={pNum}
                    className={`btn-sm ${pNum === data.currentPage ? 'btn-primary' : 'btn-secondary'}`}
                    data-action="MidTermMarksView.goToPage" onClick={() => { goToPage(pNum) }}
                    style={{padding: "0.3rem 0.6rem", fontSize: "0.8rem", fontWeight: "700"}}
                  >
                    {pNum}
                  </button>);
              })}

              <button
                className="btn-secondary btn-sm"
                disabled={data.currentPage >= data.totalPages}
                data-action="MidTermMarksView.goToPage" onClick={() => { goToPage(data.currentPage + 1) }}
                style={{padding: "0.3rem 0.6rem", fontSize: "0.8rem"}}
              >
                Next →
              </button>
            </div>
          </div></>)}
      </div></>);
  }

  /**
   * SELECTED STUDENT MID-TERM MARKS MANAGEMENT PANEL
   */
  function renderStudentMarksPanel(student:DocumentFields, user:SessionUser) {
    let marks = state.selectedStudentMarksList || [];
    if (state.selectedAssessment) {
      marks = marks.filter(m => m.examName === state.selectedAssessment);
    }
    const isAdmin = user.role === 'ADMIN';

    return (<><div className="card" style={{padding: "0", overflow: "hidden", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", animation: "fadeIn 0.2s ease-out"}}>


        <div style={{padding: "1.5rem", background: "linear-gradient(135deg, #1E293B 0%, #0F172A 100%)", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem"}}>
          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.5px"}}>STUDENT DETAILS</div>
            <h2 style={{fontSize: "1.35rem", fontWeight: "800", margin: "0.2rem 0 0.4rem 0"}}>{student.name}</h2>
            <div style={{fontSize: "0.85rem", color: "#CBD5E1", display: "flex", flexWrap: "wrap", gap: "1rem"}}>
              <span>Registration No.: <strong style={{color: "#60A5FA"}}>{student.registrationNumber || student.rollNumber}</strong></span>
              <span>Department: <strong>{student.department || 'CSE'}</strong></span>
              <span>Semester: <strong>{student.semester || 2}</strong></span>
              <span>Section: <strong>{student.section || 'A'}</strong></span>
            </div>
          </div>

          <div style={{display: "flex", gap: "0.5rem"}}>
            <button className="btn-secondary btn-sm" data-action="MidTermMarksView.backToSearch" onClick={() => { backToSearch() }} style={{background: "rgba(255,255,255,0.1)", color: "white", borderColor: "rgba(255,255,255,0.2)", fontWeight: "700"}}>
              ← Back
            </button>
            <button className="btn-primary btn-sm" data-action="MidTermMarksView.openAddMarksModal" onClick={() => { openAddMarksModal() }} style={{fontWeight: "700", boxShadow: "0 4px 6px -1px rgba(37,99,235,0.4)"}}>
              <Icon name="plus-circle" style={{width: "16px", height: "16px", display: "inline"}} /> + Add Marks
            </button>
          </div>
        </div>


        <div style={{padding: "1.5rem"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem"}}>
            <h3 style={{fontSize: "1.1rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>
              MID-TERM MARKS {state.selectedAssessment ? (<><span style={{color: "var(--color-primary)"}}>— Assessment: {state.selectedAssessment}</span></>) : ''}
            </h3>
            <span style={{fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Total Evaluated: {marks.length} Subjects</span>
          </div>

          {state.isLoadingMarks ? (<><div style={{padding: "3rem", textAlign: "center"}}>
              <div className="spinner" style={{margin: "0 auto 1rem auto", width: "32px", height: "32px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s linear infinite"}}></div>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.85rem"}}>Loading student's mid-term marks...</p>
            </div></>) : marks.length === 0 ? (<><div style={{padding: "3rem", textAlign: "center", background: "#F8FAFC", borderRadius: "8px", border: "1px dashed #CBD5E1"}}>
              <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", marginBottom: "1rem"}}>No {state.selectedAssessment || 'mid-term'} mark records currently exist for this student.</p>
              <button className="btn-primary btn-sm" data-action="MidTermMarksView.openAddMarksModal" onClick={() => { openAddMarksModal() }} style={{fontWeight: "700"}}>
                + Add First Mark Record
              </button>
            </div></>) : (<><div className="table-responsive">
              <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
                <thead>
                  <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                    <th style={{textAlign: "left", padding: "0.85rem 1rem"}}>Subject</th>
                    <th style={{textAlign: "left", padding: "0.85rem 1rem"}}>Exam</th>
                    <th style={{textAlign: "center", padding: "0.85rem 1rem"}}>Marks</th>
                    <th style={{textAlign: "center", padding: "0.85rem 1rem"}}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {marks.map(m => {
                    const isFacultyAuthorized = state.allowed.has(m.subjectId);
                    return (<tr key={m.id} style={{borderBottom: "1px solid #F1F5F9"}}>
                        <td style={{fontWeight: "700", color: "var(--color-navy-dark)", padding: "0.85rem 1rem"}}>
                          {m.subjectName}
                          <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: "500"}}>Code: {m.subjectCode}</div>
                        </td>
                        <td style={{fontWeight: "600", color: "#334155", padding: "0.85rem 1rem"}}>
                          {m.examName || 'Mid-Term 1'}
                        </td>
                        <td style={{textAlign: "center", padding: "0.85rem 1rem"}}>
                          <span style={{fontSize: "0.95rem", fontWeight: "800", color: "#2563EB", background: "#EFF6FF", padding: "0.3rem 0.75rem", borderRadius: "6px", border: "1px solid #BFDBFE"}}>
                            {m.obtainedMarks} / {m.maxMarks}
                          </span>
                        </td>
                        <td style={{textAlign: "center", padding: "0.85rem 1rem", whiteSpace: "nowrap"}}>
                          {(isAdmin || isFacultyAuthorized) ? (<><button
                              className="btn-icon"
                              title="Edit Marks"
                              aria-label="Edit Marks"
                              data-action="MidTermMarksView.openEditMarksModal" onClick={() => { openEditMarksModal(m.id) }}
                              style={{color: "#2563EB", marginRight: "4px"}}
                            >
                              <Icon name="edit-2" style={{width: "16px", height: "16px"}} />
                            </button>

                            <button
                              className="btn-icon"
                              title="Remove Record"
                              aria-label="Remove Record"
                              data-action="MidTermMarksView.confirmDeleteMarksModal" onClick={() => { confirmDeleteMarksModal(m.id) }}
                              style={{color: "var(--color-danger)", marginRight: "4px"}}
                            >
                              <Icon name="trash-2" style={{width: "16px", height: "16px"}} />
                            </button>

                            {(m.auditHistory && m.auditHistory.length > 0) ? (<><button
                                className="btn-icon"
                                title={`Inspect Audit Log (${m.auditHistory.length} revisions)`}
                                aria-label="Audit Log"
                                data-action="MidTermMarksView.openAuditHistoryModal" onClick={() => { openAuditHistoryModal(m.id) }}
                                style={{color: "#8B5CF6"}}
                              >
                                <Icon name="history" style={{width: "16px", height: "16px"}} />
                              </button></>) : ''}</>) : (<><span style={{fontSize: "0.75rem", color: "#94A3B8"}}>Unauthorized</span></>)}
                        </td>
                      </tr>);
                  })}
                </tbody>
              </table>
            </div></>)}
        </div>
      </div></>);
  }

  // =========================================================================
  // ACTIONS & HANDLERS (SEARCH, CASCADING FILTERS, CLEAR, MODALS)
  // =========================================================================
  async function executeQuickSearch() {
    const input = document.querySelector<HTMLInputElement>('#mtm-quick-reg-input');
    const val = input ? input.value : state.searchRegistrationNo;
    if (!val || !val.trim()) {
      UIService.showToast("Please enter a student Registration Number.", "warning");
      return;
    }

    state.searchRegistrationNo = val.trim();
    state.searchPerformed = true;
    state.selectedStudentForMarks = null;
    state.filterStudentsResult = null;

    // Fast direct lookup with active user authorization
    const user = authService.getCurrentUser();
    if(!user)return;
    state.searchedStudent = await midTermMarksService.findStudentByRegistration(state.searchRegistrationNo, user) ?? null;
    renderDynamicViewport();
  }

  function onFilterYearChange(val:string) {
    state.selectedYear = val;
  }

  function onFilterDeptChange(val:string) {
    state.selectedDepartment = val;
  }

  function onFilterSemChange(val:string) {
    state.selectedSemester = val;
  }

  function onFilterSecChange(val:string) {
    state.selectedSection = val;
  }

  function onFilterAssessmentChange(val:string) {
    state.selectedAssessment = val;
    if (state.selectedStudentForMarks) {
      renderDynamicViewport();
    }
  }

  function onFilterSubjectChange(val:string) {
    state.selectedSubject = val;
  }

  async function executeClassFilter(page = 1) {
    state.searchPerformed = false;
    state.searchedStudent = null;
    state.selectedStudentForMarks = null;

    // Query paginated class students with active user authorization
    const user = authService.getCurrentUser();
    if(!user)return;
    state.filterStudentsResult = await midTermMarksService.filterStudentsByClass({
      enrollmentYear: state.selectedYear,
      department: state.selectedDepartment,
      semester: state.selectedSemester,
      section: state.selectedSection,
      page: page,
      pageSize: 20
    }, user);

    renderDynamicViewport();
  }

  function goToPage(pageNum:number) {
    executeClassFilter(pageNum);
  }

  function clearAllFilters() {
    state.reset++;state.searchRegistrationNo = '';
    state.searchedStudent = null;
    state.searchPerformed = false;
    state.selectedYear = 'ALL';
    state.selectedDepartment = 'ALL';
    state.selectedSemester = 'ALL';
    state.selectedSection = 'ALL';
    state.selectedAssessment = '';
    state.selectedSubject = 'ALL';
    state.filterStudentsResult = null;
    state.selectedStudentForMarks = null;
    state.selectedStudentMarksList = [];
    if(state.active)refresh();
  }

  function viewStudentMarks(studentId:string) {
    const students = state.students || [];
    const student = students.find(s => s.id === studentId || s.registrationNumber === studentId);
    if (!student) {
      UIService.showToast("Student information not found.", "danger");
      return;
    }

    state.selectedStudentForMarks = student;
    state.isLoadingMarks = true;
    renderDynamicViewport();

    // Fetch marks specifically for this student
    setTimeout(()=>{
      if(state.active && state.selectedStudentForMarks===student)void loadMarks(student).catch(error=>UIService.showToast(String(error),'danger'))
    },100)
  }
  function backToSearch() {
    state.selectedStudentForMarks = null;
    state.selectedStudentMarksList = [];
    renderDynamicViewport();
  }

  function renderBulkMarksTable(data:DocumentFields, _user:SessionUser) {
    const subjects = state.subjects || [];
    const subject = subjects.find(s => s.id === state.selectedSubject) || { name: state.selectedSubject, code: 'N/A' };
    const deptObj = state.departments.find(d => d.id === state.selectedDepartment || d.code === state.selectedDepartment);
    const deptName = deptObj ? deptObj.code : (state.selectedDepartment !== 'ALL' ? state.selectedDepartment : 'CSE');

    return (<><div className="card" style={{padding: "0", overflow: "hidden", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"}}>
        <div style={{padding: "1.5rem", background: "linear-gradient(135deg, #1E293B 0%, #0F172A 100%)", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem"}}>
          <div>
            <div style={{fontSize: "0.75rem", fontWeight: "700", color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.5px"}}>BULK MARKS ENTRY</div>
            <h2 style={{fontSize: "1.35rem", fontWeight: "800", margin: "0.2rem 0 0.4rem 0"}}>{subject.name} ({subject.code})</h2>
            <div style={{fontSize: "0.85rem", color: "#CBD5E1", display: "flex", flexWrap: "wrap", gap: "1rem"}}>
              <span>Assessment: <strong style={{color: "#60A5FA"}}>{state.selectedAssessment}</strong></span>
              <span>Class: <strong>{deptName} — Sem {state.selectedSemester !== 'ALL' ? state.selectedSemester : '2'} ({state.selectedSection !== 'ALL' ? state.selectedSection : 'A'})</strong></span>
            </div>
          </div>
          <div style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "rgba(255,255,255,0.1)", padding: "0.5rem 1rem", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.2)"}}>
            <label style={{fontSize: "0.85rem", fontWeight: "700"}}>Max Marks:</label>
            <input type="number" id="bulk-mtm-max" defaultValue="20" min="1" style={{width: "60px", padding: "0.2rem 0.5rem", borderRadius: "4px", border: "1px solid #CBD5E1", color: "#0F172A", fontWeight: "700", textAlign: "center"}} />
          </div>
        </div>

        {data.items.length === 0 ? (<><div style={{padding: "3rem", textAlign: "center"}}>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem"}}>No students found matching the selected class criteria.</p>
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                  <th style={{textAlign: "left", padding: "0.85rem 1.25rem"}}>Registration No.</th>
                  <th style={{textAlign: "left", padding: "0.85rem 1.25rem"}}>Student Name</th>
                  <th style={{textAlign: "center", padding: "0.85rem 1.25rem", width: "150px"}}>Obtained Marks</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((s:DocumentFields) => {
                  // Bulk marks table requires prefetched data. For now, leave empty.

                  const val = '';
                  return (<tr key={s.id} style={{borderBottom: "1px solid #F1F5F9"}}>
                      <td style={{fontWeight: "800", fontFamily: "monospace", color: "#2563EB", padding: "0.85rem 1.25rem"}}>
                        {s.registrationNumber || s.rollNumber}
                      </td>
                      <td style={{fontWeight: "700", color: "var(--color-navy-dark)", padding: "0.85rem 1.25rem"}}>
                        {s.name}
                      </td>
                      <td style={{textAlign: "center", padding: "0.85rem 1.25rem"}}>
                        <input type="number" className="form-control bulk-mark-input" data-student-id={s.id} defaultValue={val} min="0" placeholder="-" style={{textAlign: "center", fontWeight: "800", color: "#2563EB"}} />
                      </td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div>

          <div style={{padding: "1.25rem", background: "#F8FAFC", borderTop: "1px solid #E2E8F0", textAlign: "right"}}>
            <button className="btn-primary" data-action="MidTermMarksView.saveBulkMarks" onClick={() => { saveBulkMarks() }} style={{padding: "0.65rem 1.5rem", fontWeight: "800", boxShadow: "0 4px 6px -1px rgba(37,99,235,0.4)"}}>
              <Icon name="save" style={{width: "18px", height: "18px", display: "inline", marginRight: "0.3rem"}} /> SAVE ALL MARKS
            </button>
          </div></>)}
      </div></>);
  }

  /**
   * SAVE BULK MARKS (Iterates inputs, validates, uses existing service layer)
   */
  async function saveBulkMarks() {
    if(state.saving)return
    const maxMarksVal = field('bulk-mtm-max');
    const maxMarks = parseInt(maxMarksVal, 10);
    if (isNaN(maxMarks) || maxMarks <= 0) {
      UIService.showToast("Invalid Maximum Marks.", "danger");
      return;
    }

    const inputs = document.querySelectorAll<HTMLInputElement>('.bulk-mark-input');
    const user = authService.getCurrentUser();
    if(!user)return;
    let successCount = 0;
    let errorCount = 0;

    try {
      state.saving=true;
      for(const input of Array.from(inputs)){
        const val = input.value.trim();
        if (val === '') continue; // Skip empty inputs
        const obtainedMarks = parseInt(val, 10);
        const studentId = input.getAttribute('data-student-id');

        if (isNaN(obtainedMarks) || obtainedMarks < 0 || obtainedMarks > maxMarks) {
          errorCount++;
          input.style.borderColor = 'red';
          continue;
        }

        input.style.borderColor = ''; // Reset

        const filteredItems = Array.isArray(state.filterStudentsResult?.items) ? (state.filterStudentsResult.items as DocumentFields[]) : [];
        const student = state.students.find(s => s.id === studentId) || filteredItems.find(s => s.id === studentId);
        if (!student) {
          errorCount++;
          continue;
        }

        await midTermMarksService.addMarkRecord({
          studentId: student.id,
          subjectId: state.selectedSubject,
          examName: state.selectedAssessment,
          maxMarks: maxMarks,
          obtainedMarks: obtainedMarks,
          semester: student.semester || state.selectedSemester || 2,
          academicSession: student.academicSession || '2026-27'
        }, user);

        successCount++;
      }

      if (errorCount > 0) {
        UIService.showToast(`${errorCount} marks were invalid and skipped. Max marks is ${maxMarks}.`, "warning");
      }
      if (successCount > 0) {
        UIService.showToast(`${state.selectedAssessment} marks saved successfully for ${successCount} students.`, "success");
      }

      renderDynamicViewport();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
    }finally{state.saving=false}
  }

  // =========================================================================
  // MODALS (ADD, EDIT, DELETE & AUDIT TRAIL)
  // =========================================================================

  /**
   * OPEN ADD MARKS MODAL
   */
  function openAddMarksModal() {
    if (!state.selectedStudentForMarks) return;
    const student = state.selectedStudentForMarks;
    if(!student)return
    const subjects:DocumentFields[] = state.subjects.length > 0 ? state.subjects : (typeof subjectService !== 'undefined' && subjectService.getSubjects ? subjectService.getSubjects() : []);

    const modalHtml = (<><form id="add-mtm-form" onSubmit={event => { event.preventDefault() }}>
        <div style={{background: "#F8FAFC", padding: "0.85rem", borderRadius: "8px", border: "1px solid #E2E8F0", marginBottom: "1rem", fontSize: "0.85rem"}}>
          <div><strong>Student:</strong> {student.name} ({student.registrationNumber || student.rollNumber})</div>
          <div><strong>Class:</strong> {student.department || 'CSE'} — Semester {student.semester || 2} ({student.section || 'A'})</div>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label" style={{fontWeight: "700"}}>Subject <span style={{color: "red"}}>*</span></label>
          <select id="add-mtm-subject" className="form-control" required>
            {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
          </select>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Exam <span style={{color: "red"}}>*</span></label>
            <select id="add-mtm-exam" className="form-control" required>
              <option value="Mid-Term 1">Mid-Term 1</option>
              <option value="Mid-Term 2">Mid-Term 2</option>
              <option value="OBT">OBT</option>
            </select>
          </div>

          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Academic Session</label>
            <input type="text" id="add-mtm-session" className="form-control" defaultValue={student.academicSession || '2026-27'} readOnly style={{background: "#F1F5F9"}} />
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Maximum Marks <span style={{color: "red"}}>*</span></label>
            <input type="number" id="add-mtm-max" className="form-control" defaultValue="20" min="1" required />
          </div>

          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Obtained Marks <span style={{color: "red"}}>*</span></label>
            <input type="number" id="add-mtm-obt" className="form-control" defaultValue="18" min="0" required placeholder="0 to Max" />
          </div>
        </div>
      </form></>);

    openReactModal(
      "ADD MID-TERM MARKS",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Marks',
          className: 'btn-primary',
          onClick: async () => {
            const subjectId = field('add-mtm-subject');
            const examName = field('add-mtm-exam');
            const maxMarks = field('add-mtm-max');
            const obtainedMarks = field('add-mtm-obt');
            const academicSession = field('add-mtm-session');

            try {
              const user = authService.getCurrentUser();
    if(!user)return;
              await midTermMarksService.addMarkRecord({
                studentId: student.id,
                subjectId,
                examName,
                maxMarks,
                obtainedMarks,
                semester: student.semester || 2,
                academicSession
              }, user);

              UIService.showToast("Mid-Term marks added successfully.", "success");
              UIService.closeModal();

              // Refresh marks list locally
              await loadMarks(student);
              renderDynamicViewport();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  /**
   * OPEN EDIT MARKS MODAL
   */
  function openEditMarksModal(markId:string) {
    const mark = (state.selectedStudentMarksList || []).find(m => m.id === markId);
    if (!mark) return;
    const student = state.selectedStudentForMarks;
    if(!student)return

    const modalHtml = (<><form id="edit-mtm-form" onSubmit={event => { event.preventDefault() }}>
        <div style={{background: "#F8FAFC", padding: "0.85rem", borderRadius: "8px", border: "1px solid #E2E8F0", marginBottom: "1rem", fontSize: "0.85rem"}}>
          <div><strong>Student:</strong> {student.name} ({student.registrationNumber || student.rollNumber})</div>
          <div><strong>Subject:</strong> {mark.subjectName} ({mark.subjectCode})</div>
          <div><strong>Exam:</strong> {mark.examName || 'Mid-Term 1'}</div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Maximum Marks</label>
            <input type="number" className="form-control" defaultValue={mark.maxMarks} readOnly style={{background: "#F1F5F9"}} />
          </div>

          <div>
            <label className="form-label" style={{fontWeight: "700"}}>Obtained Marks <span style={{color: "red"}}>*</span></label>
            <input type="number" id="edit-mtm-obt" className="form-control" defaultValue={mark.obtainedMarks} min="0" max={mark.maxMarks} required />
          </div>
        </div>
      </form></>);

    openReactModal(
      "EDIT MID-TERM MARKS",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: async () => {
            const newObt = field('edit-mtm-obt');

            try {
              const user = authService.getCurrentUser();
    if(!user)return;
              await midTermMarksService.updateMarkRecord(markId, newObt, user);

              UIService.showToast("Mid-Term marks updated successfully.", "success");
              UIService.closeModal();

              // Refresh marks list locally
              await loadMarks(student);
              renderDynamicViewport();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  /**
   * DELETE CONFIRMATION MODAL
   */
  function confirmDeleteMarksModal(markId:string) {
    const mark = (state.selectedStudentMarksList || []).find(m => m.id === markId);
    if (!mark) return;
    const student = state.selectedStudentForMarks;
    if(!student)return

    const dialogHtml = (<><div style={{padding: "0.5rem 0", textAlign: "center"}}>
        <div style={{width: "54px", height: "54px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
          <Icon name="trash-2" style={{width: "26px", height: "26px"}} />
        </div>
        <h3 style={{fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>Remove Mid-Term Mark Record?</h3>
        <p style={{fontSize: "0.9rem", color: "var(--color-text-muted)", margin: "0 0 1rem 0"}}>
          Are you sure you want to remove the mark record for <strong>{mark.subjectName} ({mark.examName})</strong>?
        </p>

        <div style={{background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "0.75rem", borderRadius: "8px", fontSize: "0.88rem", display: "inline-block", textAlign: "left"}}>
          <div><strong>Student:</strong> {student.name}</div>
          <div><strong>Score:</strong> {mark.obtainedMarks} / {mark.maxMarks}</div>
        </div>
      </div></>);

    openReactModal(
      "Confirm Mark Record Removal",
      dialogHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Confirm Removal',
          className: 'btn-primary',
          onClick: async () => {
            try {
              const user = authService.getCurrentUser();
    if(!user)return;
              await midTermMarksService.deleteMarkRecord(markId, user);

              UIService.showToast("Mid-Term mark record removed successfully.", "info");
              UIService.closeModal();

              // Refresh marks list locally
              await loadMarks(student);
              renderDynamicViewport();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  /**
   * AUDIT REVISION HISTORY MODAL (ADMIN / FACULTY INSPECTION)
   */
  async function openAuditHistoryModal(markId:string) {
    const history:DocumentFields[] = await midTermMarksService.getAuditHistory(markId);
    const mark = (state.selectedStudentMarksList || []).find(m => m.id === markId);

    if (history.length === 0) {
      UIService.showToast("No revision history for this mark record.", "info");
      return;
    }

    const rows = history.map((h, i) => (<tr key={i} style={{borderBottom: "1px solid #F1F5F9"}}>
        <td style={{fontWeight: "700", color: "var(--color-navy-dark)", fontSize: "0.82rem"}}>#{i + 1}</td>
        <td style={{fontWeight: "700", color: "var(--color-danger)", fontSize: "0.85rem"}}>{h.oldMarks}</td>
        <td style={{fontWeight: "700", color: "#10B981", fontSize: "0.85rem"}}>{h.newMarks}</td>
        <td style={{fontWeight: "600", color: "#334155", fontSize: "0.82rem"}}>{h.changedBy}</td>
        <td style={{fontSize: "0.78rem", color: "var(--color-text-muted)"}}>{h.changedAt}</td>
      </tr>));

    const modalHtml = (<><div style={{padding: "0.5rem 0"}}>
        <div style={{marginBottom: "1rem", fontSize: "0.85rem", color: "var(--color-text-muted)"}}>
          Subject: <strong>{mark ? mark.subjectName : ''}</strong> | Exam: <strong>{mark ? mark.examName : ''}</strong>
        </div>

        <div className="table-responsive">
          <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
            <thead>
              <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                <th>Rev</th>
                <th>Old Marks</th>
                <th>New Marks</th>
                <th>Changed By</th>
                <th>Changed At</th>
              </tr>
            </thead>
            <tbody>
              {rows}
            </tbody>
          </table>
        </div>
      </div></>);

    openReactModal(
      "CORRECTION AUDIT HISTORY",
      modalHtml,
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() }
      ]
    );
  }
    const user = authService.getCurrentUser();
    if(!user)return;
    if (!user) return (<><div>Please log in.</div></>);

    // Role Protection
    if (user.role === 'STUDENT') {
      return renderStudentSelfView(user);
    } else {
      return renderHybridManagementView(user);
    }
}

// Optional, explicit preload. Mounting the search page must not start a read.
export let preloadStudentMarks: (() => Promise<void> | undefined) | undefined
