import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'

export function ExamResultsView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
  selectedSemester: null as string|null,
  selectedFacultySubjectId: 'ALL',

  // Admin Result Filters
  adminFilterYear: '2026',
  adminFilterDept: '',
  adminFilterSem: '',
  adminFilterClass: '',
  adminFilterStudent: '',
  adminSearchRegNo: '',

  loading: true,
  hasError: false,
  profileMissing: false,
  myStudent: null as DocumentFields|null,
  students: [] as DocumentFields[],
  subjects: [] as DocumentFields[],
  classes: [] as DocumentFields[],
  departments: [] as DocumentFields[],
  results: [] as DocumentFields[],
  summary: null as DocumentFields|null,
  facultyResults: [] as DocumentFields[],
  authorizedSubjectIds: new Array<string>(),
    _isFetching:false,
  }))
  useLayoutEffect(()=>{
    let cancelled=false

    state.active=true
    queueMicrotask(()=>{
      if(cancelled)return
      void fetchData()
    })
    return ()=>{cancelled=true;state.active=false;}
  },[state])
  async function fetchData() {
    if (state._isFetching) return;
    state._isFetching = true;
    state.loading = true;
    state.hasError = false;
    state.profileMissing = false;
    if(state.active)refresh();

    try {
      const fetchPromise = (async () => {
        state.students = typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore ? await studentService.getStudentsFromFirestore() : (typeof studentService !== 'undefined' ? studentService.getStudents() : []);
        state.subjects = typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : (typeof subjectService !== 'undefined' ? subjectService.getSubjects() : []);
        state.departments = typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore ? await departmentService.getDepartmentsFromFirestore() : (typeof departmentService !== 'undefined' ? departmentService.getDepartments() : []);
        state.classes = typeof classService !== 'undefined' && classService.getClassesFromFirestore ? await classService.getClassesFromFirestore() : (typeof classService !== 'undefined' ? classService.getClasses() : []);

        const user = authService.getCurrentUser();
        if(!user)return

        if (user.role === 'STUDENT') {
          let resolvedStudent = null;
          if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
            resolvedStudent = await studentService.resolveStudentProfile(user);
          } else {
            resolvedStudent = state.students.find(s => s.email === user.email || s.userId === user.uid || s.id === user.id);
          }

          if (!resolvedStudent && !user.name) {
            state.profileMissing = true;
          } else {
            state.myStudent = resolvedStudent || { id: user.uid || user.id, name: user.name || user.displayName || 'Student', email: user.email, rollNumber: 'N/A' };
            if (state.selectedSemester === null) {
              state.selectedSemester = String((resolvedStudent && (resolvedStudent.currentSemester || resolvedStudent.semester)) || 1);
            }
            state.results = await ExamResultService.getPublishedResults(state.myStudent.id, Number(state.selectedSemester), user);
            state.summary = await ExamResultService.calculateStudentSummary(state.myStudent.id, Number(state.selectedSemester), user);
          }
        } else if (AuthorizationService.isAcademicStaff(user)) {
          state.authorizedSubjectIds = await AuthorizationService.getAuthorizedSubjectIds(user);
          const allResults = await ExamResultService.getAllResults();
          state.facultyResults = await AuthorizationService.filterStudentResultForRole(user, allResults);
        } else {
          if (state.adminFilterStudent) {
            state.results = await ExamResultService.getStudentResults(state.adminFilterStudent, null, user);
          } else {
            state.results = [];
          }
        }
      })();

      let reqTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise((_, reject) => {
        reqTimeoutId = setTimeout(() => reject(new Error('Request timed out')), 10000);
      });
      await Promise.race([fetchPromise, timeoutPromise]).finally(() => {
        if (reqTimeoutId !== undefined) clearTimeout(reqTimeoutId);
      });

      state.loading = false;
      state._isFetching = false;
      if(state.active)refresh();
    } catch(e) {
      console.error("ExamResultsView fetchData Error:", e);
      state.hasError = true;
      state.loading = false;
      state._isFetching = false;
      if(state.active)refresh();
    }
  }

  function renderStudentView(_user:SessionUser) {
    const student = state.myStudent;
    if (!student) return '';
    const results = state.results || [];
    const summary = state.summary || { totalMarks: 0, maxMarks: 0, percentage: 0, sgpa: 0, status: 'N/A' };
    const subjects = state.subjects || [];

    // Resolve Department
    let deptName = student?.department || '—';
    if (student?.departmentId && state.departments) {
      const d = state.departments.find(d => d.id === student.departmentId);
      if (d && d.name) deptName = d.name;
    }

    const hasResults = results.length > 0;

    // Determine overall result status badge
    let statusBadgeColor = 'var(--color-text-muted)';
    if (hasResults) {
      if (summary.status === 'PASS') statusBadgeColor = 'var(--color-success)';
      else if (summary.status === 'FAIL') statusBadgeColor = 'var(--color-danger)';
      else if (summary.status === 'ABSENT') statusBadgeColor = 'var(--color-warning)';
      else if (summary.status === 'WITHHELD') statusBadgeColor = 'var(--color-primary)';
    }

    return (<><style>{printStyles}</style>

      <div className="page-header no-print" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>EXAMINATION RESULTS</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Student: <strong>{student.name}</strong> | Registration No: <strong>{student.registrationNumber || student.rollNumber || '—'}</strong>
          </p>
        </div>

        <div>
          <select value={state.selectedSemester ?? ""} className="form-control" style={{fontWeight: "700", minWidth: "160px", padding: "0.6rem 1rem"}} data-action="ExamResultsView.selectSemester" onChange={event => { selectSemester(event.currentTarget.value) }}>
            <option value="1">Semester 1</option>
            <option value="2">Semester 2</option>
            <option value="3">Semester 3</option>
            <option value="4">Semester 4</option>
            <option value="5">Semester 5</option>
            <option value="6">Semester 6</option>
            <option value="7">Semester 7</option>
            <option value="8">Semester 8</option>
          </select>
        </div>
      </div>

      <div className="result-print-area">

        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1.25rem 1.5rem", background: "var(--color-navy-dark)", color: "white", borderRadius: "8px 8px 0 0"}}>
          <h2 style={{fontSize: "1.1rem", fontWeight: "800", margin: "0", letterSpacing: "1px"}}>SEMESTER {state.selectedSemester} — EXAMINATION RESULT</h2>
          {hasResults ? (<><span style={{background: "rgba(255,255,255,0.2)", padding: "0.25rem 0.75rem", borderRadius: "20px", fontSize: "0.75rem", fontWeight: "700", letterSpacing: "0.5px"}}><Icon name="check-circle" style={{width: "12px", height: "12px", display: "inline-block", marginRight: "4px"}} /> OFFICIALLY PUBLISHED</span></>) : ''}
        </div>


        <div style={{background: "white", border: "1px solid var(--color-border)", borderTop: "none", padding: "1.5rem", marginBottom: "1.5rem", borderRadius: "0 0 8px 8px"}}>
          <h3 style={{fontSize: "0.85rem", textTransform: "uppercase", color: "var(--color-text-muted)", fontWeight: "800", margin: "0 0 1rem 0", letterSpacing: "1px"}}>STUDENT INFORMATION</h3>

          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem"}}>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Student Name</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)", textTransform: "uppercase"}}>{student.name}</div>
            </div>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Roll Number</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>{student.rollNumber || student.rollNo || '—'}</div>
            </div>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Registration No.</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>{student.registrationNumber || '—'}</div>
            </div>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Department</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>{deptName}</div>
            </div>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Semester</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>Semester {state.selectedSemester}</div>
            </div>
            <div>
              <div style={{fontSize: "0.75rem", color: "var(--color-text-light)"}}>Academic Year</div>
              <div style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>{results[0]?.academicYear || '—'}</div>
            </div>
          </div>
        </div>

        {!hasResults ? (<><div className="glass-panel" style={{padding: "4rem", textAlign: "center", border: "1px solid var(--color-border)", borderRadius: "8px"}}>
            <Icon name="file-x" style={{width: "48px", height: "48px", color: "var(--color-text-light)", marginBottom: "1rem"}} />
            <h2 style={{fontSize: "1.25rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>No Result Published Yet</h2>
            <p style={{color: "var(--color-text-muted)", margin: "0"}}>Examination results for Semester {state.selectedSemester} have not been published yet.</p>
          </div></>) : (<><div className="result-summary-cards">
            <div className="result-summary-card">
              <div className="result-summary-title">Total Subjects</div>
              <div className="result-summary-val">{results.length}</div>
              <div className="result-summary-sub">Subjects in Semester {state.selectedSemester}</div>
            </div>
            <div className="result-summary-card">
              <div className="result-summary-title">Marks Obtained</div>
              <div className="result-summary-val" style={{color: "var(--color-primary)"}}>{summary.totalMarks} <span style={{fontSize: "1rem", color: "var(--color-text-light)"}}>/ {summary.maxMarks}</span></div>
              <div className="result-summary-sub">Total Marks</div>
            </div>
            <div className="result-summary-card">
              <div className="result-summary-title">Percentage</div>
              <div className="result-summary-val">{summary.percentage}%</div>
              <div className="result-summary-sub">Semester Percentage</div>
            </div>
            <div className="result-summary-card">
              <div className="result-summary-title">SGPA</div>
              <div className="result-summary-val" style={{color: "var(--color-navy-dark)"}}>{summary.sgpa.toFixed(2)}</div>
              <div className="result-summary-sub">Semester Grade Point Average</div>
            </div>
          </div>


          <div style={{background: "white", border: "1px solid var(--color-border)", borderRadius: "8px", marginBottom: "1.5rem", overflow: "hidden"}}>
            <div style={{padding: "1rem 1.5rem", borderBottom: "1px solid var(--color-border)", background: "#F8FAFC"}}>
              <h3 style={{fontSize: "0.85rem", textTransform: "uppercase", color: "var(--color-text-muted)", fontWeight: "800", margin: "0", letterSpacing: "1px"}}>SUBJECT-WISE RESULT</h3>
            </div>
            <div className="table-responsive">
              <table className="result-table" style={{width: "100%", textAlign: "left", borderCollapse: "collapse"}}>
                <thead style={{background: "#F1F5F9", fontSize: "0.8rem", textTransform: "uppercase", color: "var(--color-navy-dark)"}}>
                  <tr>
                    <th style={{width: "50px", textAlign: "center"}}>#</th>
                    <th>Code</th>
                    <th>Subject</th>
                    <th style={{textAlign: "center"}}>Max Marks</th>
                    <th style={{textAlign: "center"}}>Marks Obtained</th>
                    <th style={{textAlign: "center"}}>Grade</th>
                    <th style={{textAlign: "center"}}>Point</th>
                    <th style={{textAlign: "center"}}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => {
                    const sub = subjects.find(s => s.id === (r?.subjectId || r?.id));
                    const code = sub?.code || r?.subjectCode || 'N/A';
                    const name = sub?.name || r?.subjectName || r?.subjectId || 'Subject information unavailable';

                    // Derive Pass/Fail at subject level based on 40% mapping
                    const isPass = (r?.marks || 0) >= ((r?.maxMarks || 0) * 0.4);
                    const gradePointMap:Record<string,number> = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'P': 4, 'F': 0 };
                    const point = gradePointMap[r?.grade] !== undefined ? gradePointMap[r?.grade] : 7;

                    return (<tr key={r.id} style={{fontSize: "0.9rem"}}>
                        <td style={{textAlign: "center", color: "var(--color-text-light)"}}>{i + 1}</td>
                        <td style={{fontWeight: "600", fontFamily: "monospace", color: "var(--color-navy-dark)"}}>{code}</td>
                        <td style={{fontWeight: "600"}}>{name}</td>
                        <td style={{textAlign: "center", color: "var(--color-text-light)"}}>{r?.maxMarks || 0}</td>
                        <td style={{textAlign: "center", fontWeight: "700", color: "var(--color-navy-dark)"}}>{r?.marks || 0}</td>
                        <td style={{textAlign: "center"}}><span style={{fontWeight: "800", color: r?.grade === 'F' ? 'var(--color-danger)' : 'var(--color-success)'}}>{r?.grade || '—'}</span></td>
                        <td style={{textAlign: "center", fontWeight: "700"}}>{point}</td>
                        <td style={{textAlign: "center"}}><span style={{fontWeight: "700", fontSize: "0.8rem", color: isPass ? 'var(--color-success)' : 'var(--color-danger)'}}>{isPass ? 'PASS' : 'FAIL'}</span></td>
                      </tr>);
                  })}
                </tbody>
              </table>
            </div>
          </div>


          <div style={{background: "white", border: "1px solid var(--color-border)", borderRadius: "8px", marginBottom: "2rem", overflow: "hidden"}}>
            <div style={{padding: "1rem 1.5rem", borderBottom: "1px solid var(--color-border)", background: "#F8FAFC"}}>
              <h3 style={{fontSize: "0.85rem", textTransform: "uppercase", color: "var(--color-text-muted)", fontWeight: "800", margin: "0", letterSpacing: "1px"}}>SEMESTER SUMMARY</h3>
            </div>
            <div style={{padding: "1.5rem"}}>
              <table style={{width: "100%", maxWidth: "400px", fontSize: "0.95rem"}}>
                <tr>
                  <td style={{padding: "0.5rem 0", color: "var(--color-text-muted)"}}>Total Marks</td>
                  <td style={{padding: "0.5rem 0", fontWeight: "700", color: "var(--color-navy-dark)"}}>{summary.totalMarks} / {summary.maxMarks}</td>
                </tr>
                <tr>
                  <td style={{padding: "0.5rem 0", color: "var(--color-text-muted)"}}>Percentage</td>
                  <td style={{padding: "0.5rem 0", fontWeight: "700", color: "var(--color-navy-dark)"}}>{summary.percentage}%</td>
                </tr>
                <tr>
                  <td style={{padding: "0.5rem 0", color: "var(--color-text-muted)"}}>SGPA</td>
                  <td style={{padding: "0.5rem 0", fontWeight: "700", color: "var(--color-navy-dark)"}}>{summary.sgpa.toFixed(2)}</td>
                </tr>
                <tr>
                  <td style={{padding: "0.5rem 0", color: "var(--color-text-muted)"}}>Overall Grade</td>
                  <td style={{padding: "0.5rem 0", fontWeight: "800", color: summary.status === 'PASS' ? 'var(--color-success)' : 'var(--color-danger)'}}>{summary.status === 'PASS' ? (summary.sgpa >= 8.5 ? 'O' : (summary.sgpa >= 7.5 ? 'A+' : (summary.sgpa >= 6.5 ? 'A' : 'B+'))) : 'F'}</td>
                </tr>
                <tr>
                  <td style={{padding: "0.5rem 0", color: "var(--color-text-muted)"}}>Result</td>
                  <td style={{padding: "0.5rem 0", fontWeight: "800", color: statusBadgeColor}}>{summary.status}</td>
                </tr>
              </table>
            </div>
          </div>

          <div className="no-print" style={{display: "flex", gap: "1rem", justifyContent: "center", marginBottom: "2rem"}}>
            <button className="btn btn-secondary" data-action="window.print" onClick={() => { window.print() }}>
              <Icon name="download" style={{width: "18px", height: "18px", marginRight: "8px"}} /> Download Result
            </button>
            <button className="btn btn-primary" data-action="window.print" onClick={() => { window.print() }}>
              <Icon name="printer" style={{width: "18px", height: "18px", marginRight: "8px"}} /> Print Result
            </button>
          </div></>)}
      </div></>);
  }
  // =========================================================================
  // FACULTY VIEW (STRICT SUBJECT PRIVACY & ASSIGNED DATA ONLY)
  // =========================================================================
  function renderFacultyView(_user:SessionUser) {
    const authorizedSubjectIds = state.authorizedSubjectIds || [];
    const subjects = state.subjects.filter(s => authorizedSubjectIds.includes(s.id));

    const facultyResults = state.facultyResults || [];
    const students = state.students;

    return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>EXAMINATION MARKS (ASSIGNED SUBJECTS)</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Faculty Scope: <strong>Academic privacy protection active</strong>. Access limited to assigned subjects only.
          </p>
        </div>
        <button className="btn-primary" data-action="ExamResultsView.openAddModal" onClick={() => { openAddModal() }} >
          <Icon name="plus-circle" style={{width: "16px", height: "16px", display: "inline"}} /> Add Subject Result
        </button>
      </div>


      <div style={{padding: "0.85rem 1.25rem", background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: "8px", color: "#1E40AF", fontSize: "0.85rem", fontWeight: "600", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: "0.5rem"}}>
        <Icon name="shield" style={{width: "18px", height: "18px", color: "#2563EB"}} />
        <span>Academic Privacy Enforcement: You are only authorized to view and manage marks for subjects assigned to you ({subjects.map(s => s.code || s.name).join(', ') || 'Assigned Subjects'}). Complete student CGPA and other subject results are hidden.</span>
      </div>

      <div className="card" style={{padding: "1.5rem"}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "1rem"}}>
          <h3 style={{fontSize: "1.1rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>
            Assigned Subject Records ({facultyResults.length})
          </h3>

          <div>
            <select value={state.selectedFacultySubjectId} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600"}} data-action="ExamResultsView.filterFacultySubject" onChange={event => { filterFacultySubject(event.currentTarget.value) }}>
              <option value="ALL">All Assigned Subjects</option>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
            </select>
          </div>
        </div>

        {facultyResults.length === 0 ? (<><div style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            <Icon name="file-x" style={{width: "48px", height: "48px", strokeWidth: "1.5", marginBottom: "1rem", color: "#94A3B8"}} />
            <h3>No Marks Found</h3>
            <p style={{fontSize: "0.9rem"}}>No examination results have been entered for your assigned subject(s) yet.</p>
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr >
                  <th style={{textAlign: "left"}}>Student</th>
                  <th style={{textAlign: "left"}}>Subject</th>
                  <th style={{textAlign: "center"}}>Semester</th>
                  <th style={{textAlign: "center"}}>Marks Obtained</th>
                  <th style={{textAlign: "center"}}>Grade</th>
                  <th style={{textAlign: "center"}}>Status</th>
                  <th style={{textAlign: "center"}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {facultyResults
                  .filter(r => state.selectedFacultySubjectId === 'ALL' || r.subjectId === state.selectedFacultySubjectId)
                  .map(r => {
                    const stu = students.find(s => s.id === r.studentId);
                    const sub = subjects.find(s => s.id === r.subjectId);
                    return (<tr key={r.id} >
                        <td >
                          <strong style={{color: "var(--color-navy-dark)"}}>{stu ? stu.name : r.studentId}</strong>
                          <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", fontFamily: "monospace"}}>{stu ? stu.registrationNumber || stu.rollNumber : ''}</div>
                        </td>
                        <td >{sub ? sub.name : (r.subjectId || 'Subject information unavailable')}</td>
                        <td style={{textAlign: "center"}}>Sem {r.semester}</td>
                        <td style={{textAlign: "center"}}>
                          <strong style={{color: "#2563EB"}}>{r.marks}</strong> / {r.maxMarks}
                        </td>
                        <td style={{textAlign: "center"}}>
                          <span className="status-badge active" style={{fontWeight: "700"}}>{r.grade}</span>
                        </td>
                        <td style={{textAlign: "center"}}>
                          <span className={`status-badge ${r.status === 'PUBLISHED' ? 'active' : 'warning'}`}>{r.status}</span>
                        </td>
                        <td style={{textAlign: "center"}}>
                          <button type="button" className="btn-icon" style={{color: "var(--color-danger)"}} aria-label="Delete Record" title="Delete Record" data-action="ExamResultsView.deleteResult" onClick={() => { deleteResult(r.id) }}>
                            <Icon name="trash-2" style={{width: "16px", height: "16px"}} />
                          </button>
                        </td>
                      </tr>);
                  })}
              </tbody>
            </table>
          </div></>)}
      </div></>);
  }

  // =========================================================================
  // ADMIN VIEW (FULL ADMINISTRATIVE ACCESS)
  // =========================================================================
  function renderAdminView(_user:SessionUser) {
    const depts = state.departments;
    const classes = state.classes;
    const allStudents = state.students;
    const subjects = state.subjects;

    // Filter Students for dropdown based on upstream selections
    let filteredStudents = [];
    if (state.adminSearchRegNo) {
      filteredStudents = allStudents.filter(s =>
        (s.registrationNumber && s.registrationNumber.toLowerCase().includes(state.adminSearchRegNo.toLowerCase())) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(state.adminSearchRegNo.toLowerCase()))
      );
    } else {
      filteredStudents = allStudents.filter(s =>
        (!state.adminFilterYear || s.enrollmentYear == state.adminFilterYear) &&
        (!state.adminFilterDept || s.departmentId === state.adminFilterDept || s.department === state.adminFilterDept) &&
        (!state.adminFilterSem || s.semester == state.adminFilterSem) &&
        (!state.adminFilterClass || s.sectionId === state.adminFilterClass || s.section === state.adminFilterClass)
      );
    }

    const filteredClasses = classes.filter(c =>
      (!state.adminFilterDept || c.departmentId === state.adminFilterDept || c.department === state.adminFilterDept) &&
      (!state.adminFilterSem || c.semester == state.adminFilterSem)
    );

    const results=state.adminFilterStudent ? state.results : []
    return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>EXAMINATION RESULTS MANAGEMENT</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Admin Portal: Input marks, grade calculations, and publish official semester results.
          </p>
        </div>
        <button className="btn-primary" data-action="ExamResultsView.openAddModal" onClick={() => { openAddModal() }} >
          <Icon name="plus-circle" style={{width: "16px", height: "16px", display: "inline"}} /> Add Student Result
        </button>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header">
          <h3 className="card-title"><Icon name="filter" /> Target Student Result</h3>
        </div>

        <div className="card-body" style={{padding: "1.5rem"}}>

          <div style={{display: "flex", flexWrap:"wrap", gap: "1rem", marginBottom: "1.5rem", alignItems: "flex-end"}}>
            <div style={{flex: "1"}}>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Search by Registration No. / Roll No.</label>
              <input type="text" id="admin-reg-search" className="form-control" placeholder="e.g. PIET25CS..." key={state.adminSearchRegNo} defaultValue={state.adminSearchRegNo} />
            </div>
            <button className="btn-primary" data-action="ExamResultsView.searchByRegNo" onClick={() => { searchByRegNo() }}>
              <Icon name="search" /> Search
            </button>
            <button className="btn-secondary" data-action="ExamResultsView.clearFilters" onClick={() => { clearFilters() }}>
              <Icon name="refresh-cw" /> Clear All
            </button>
          </div>

          <hr style={{border: "0", borderTop: "1px solid #E2E8F0", marginBottom: "1.5rem"}} />


          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem"}}>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Enrollment Year</label>
              <select value={state.adminFilterYear} className="form-control" data-action="ExamResultsView.updateAdminFilter" onChange={event => { updateAdminFilter('year', event.currentTarget.value) }}>
                <option value="">Any Year</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
              </select>
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Department</label>
              <select value={state.adminFilterDept} className="form-control" data-action="ExamResultsView.updateAdminFilter" onChange={event => { updateAdminFilter('dept', event.currentTarget.value) }}>
                <option value="">Select Dept...</option>
                {depts.map(d => (<option key={d.id} value={d.id}>{d.name}</option>))}
              </select>
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Semester</label>
              <select value={state.adminFilterSem} className="form-control" data-action="ExamResultsView.updateAdminFilter" onChange={event => { updateAdminFilter('sem', event.currentTarget.value) }} disabled={!state.adminFilterDept}>
                <option value="">Select Sem...</option>
                {[1,2,3,4,5,6,7,8].map(s => (<option key={s} value={s}>Semester {s}</option>))}
              </select>
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Section</label>
              <select value={state.adminFilterClass} className="form-control" data-action="ExamResultsView.updateAdminFilter" onChange={event => { updateAdminFilter('class', event.currentTarget.value) }} disabled={!state.adminFilterSem}>
                <option value="">Select Section...</option>
                {filteredClasses.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
            </div>
          </div>

          <div style={{marginTop: "1.5rem"}}>
            <label className="form-label" style={{fontSize: "0.8rem"}}>Student <span style={{color: "red"}}>*</span></label>
            <select value={state.adminFilterStudent} className="form-control" style={{fontWeight: "700"}} data-action="ExamResultsView.updateAdminFilter" onChange={event => { updateAdminFilter('student', event.currentTarget.value) }} disabled={!state.adminSearchRegNo && (!state.adminFilterDept || !state.adminFilterSem)}>
              {filteredStudents.length === 0 ? (<><option value="">No students matched</option></>) : (<><option value="">Select Student ▼</option></>)}
              {filteredStudents.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.registrationNumber || s.rollNumber})</option>))}
            </select>
          </div>
        </div>
      </div>

      {!state.adminFilterStudent ? (<><div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
          <Icon name="user-search" style={{width: "48px", height: "48px", strokeWidth: "1.5", marginBottom: "1rem", color: "#94A3B8"}} />
          <h3>No Student Selected</h3>
          <p style={{fontSize: "0.9rem"}}>Please select a student from the dropdown above to load their examination results.</p>
        </div></>) : (results.length === 0 ? (<><div className="card" style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)"}}>
          <Icon name="file-x" style={{width: "48px", height: "48px", strokeWidth: "1.5", marginBottom: "1rem", color: "#94A3B8"}} />
          <h3>No Records Found</h3>
          <p style={{fontSize: "0.9rem"}}>No results exist for this student yet.</p>
        </div></>) : (<><div className="card" style={{padding: "1.5rem"}}>
          <div className="card-header" style={{marginBottom: "1rem"}}>
            <h3 className="card-title" style={{margin: "0", fontWeight: "800"}}><Icon name="award" /> Examination Records ({results.length})</h3>
          </div>

          <div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr >
                  <th style={{textAlign: "left"}}>Student</th>
                  <th style={{textAlign: "center"}}>Semester</th>
                  <th style={{textAlign: "left"}}>Subject</th>
                  <th style={{textAlign: "center"}}>Marks</th>
                  <th style={{textAlign: "center"}}>Grade</th>
                  <th style={{textAlign: "center"}}>Publish Status / Action</th>
                  <th style={{textAlign: "center"}}>Published Date</th>
                  <th style={{textAlign: "center"}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.map(r => {
                  const stu = allStudents.find(s => s.id === r.studentId);
                  const sub = subjects.find(s => s.id === r.subjectId);
                  return (<tr key={r.id} >
                      <td >
                        <strong style={{color: "var(--color-navy-dark)"}}>{stu ? stu.name : r.studentId}</strong>
                        <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", fontFamily: "monospace"}}>{stu ? stu.registrationNumber || stu.rollNumber : ''}</div>
                      </td>
                      <td style={{textAlign: "center"}}>Sem {r.semester}</td>
                      <td >{sub ? sub.name : (r.subjectId || 'Subject information unavailable')}</td>
                      <td style={{textAlign: "center"}}><strong>{r.marks}</strong> / {r.maxMarks}</td>
                      <td style={{textAlign: "center"}}><span className="status-badge active" style={{fontWeight: "700"}}>{r.grade}</span></td>
                      <td style={{textAlign: "center"}}>
                        <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem"}}>
                          <span className={`status-badge ${r.status === 'PUBLISHED' ? 'active' : 'warning'}`} style={{fontWeight: "700"}}>{r.status}</span>
                          {r.status === 'UNPUBLISHED' ? (<><button className="btn-secondary btn-sm" style={{color: "var(--color-success)", borderColor: "#BBF7D0", width: "100%"}} title="Publish Result" data-action="ExamResultsView.publishResult" onClick={() => { publishResult(r.id) }}>
                              <Icon name="check-circle" style={{width: "12px", height: "12px", display: "inline"}} /> PUBLISH
                            </button></>) : (<><button className="btn-secondary btn-sm" style={{color: "var(--color-warning)", borderColor: "#FED7AA", width: "100%"}} title="Unpublish Result" data-action="ExamResultsView.unpublishResult" onClick={() => { unpublishResult(r.id) }}>
                              <Icon name="x-circle" style={{width: "12px", height: "12px", display: "inline"}} /> UNPUBLISH
                            </button></>)}
                        </div>
                      </td>
                      <td style={{textAlign: "center"}}>{r.publishedAt || '—'}</td>
                      <td style={{textAlign: "center"}}>
                        <button type="button" className="btn-icon" style={{color: "var(--color-danger)"}} aria-label="Delete result" title="Delete" data-action="ExamResultsView.deleteResult" onClick={() => { deleteResult(r.id) }}><Icon name="trash-2" style={{width: "16px", height: "16px"}} aria-hidden="true" /></button>
                      </td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div>
        </div></>))}</>);
  }

  function updateAdminFilter(key:string, value:string) {
    if (key === 'year') {
      state.adminFilterYear = value;
    } else if (key === 'dept') {
      state.adminFilterDept = value;
      state.adminFilterClass = '';
      state.adminFilterStudent = '';
    } else if (key === 'sem') {
      state.adminFilterSem = value;
      state.adminFilterClass = '';
      state.adminFilterStudent = '';
    } else if (key === 'class') {
      state.adminFilterClass = value;
      state.adminFilterStudent = '';
    } else if (key === 'student') {
      state.adminFilterStudent = value;
      void fetchData();
    }

    // Changing an academic dropdown naturally invalidates the strict RegNo search
    if (key !== 'student') {
      state.adminSearchRegNo = '';
    }

    if(state.active)refresh();
  }

  function searchByRegNo() {
    const input = document.querySelector<HTMLInputElement>('#admin-reg-search');
    if (input) {
      state.adminSearchRegNo = input.value.trim();
      state.adminFilterStudent = ''; // Reset selected student
      if(state.active)refresh();
    }
  }

  function clearFilters() {
    state.adminFilterYear = '';
    state.adminFilterDept = '';
    state.adminFilterSem = '';
    state.adminFilterClass = '';
    state.adminFilterStudent = '';
    state.adminSearchRegNo = '';
    if(state.active)refresh();
  }

  function selectSemester(sem:string) {
    state.selectedSemester = sem;
    void fetchData();
    if(state.active)refresh();
  }

  function filterFacultySubject(subjectId:string) {
    state.selectedFacultySubjectId = subjectId;
    if(state.active)refresh();
  }

  async function openAddModal() {
    const user = authService.getCurrentUser();
    let students = state.students;
    let subjects = state.subjects;

    if (user && AuthorizationService.isAcademicStaff(user)) {
      const authorizedSubjectIds = state.authorizedSubjectIds || [];
      subjects = subjects.filter(s => authorizedSubjectIds.includes(s.id));
      const authorizedStudentIds = await AuthorizationService.getAuthorizedStudentIds(user);
      students = students.filter(s => authorizedStudentIds.includes(s.id));
    }

    if (!state.active) return;
    if (subjects.length === 0) {
      UIService.showToast("No authorized subjects available for result entry.", "warning");
      return;
    }

    const modalHtml = (<><form id="add-result-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Student *</label>
          <select defaultValue="" id="res-student" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}} required>
            <option value="" disabled>Select Student ▼</option>
            {students.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.registrationNumber || s.rollNumber})</option>))}
          </select>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Semester *</label>
            <select defaultValue="" id="res-sem" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}} required>
              <option value="" disabled>Select Semester ▼</option>
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
              <option value="3">Semester 3</option>
              <option value="4">Semester 4</option>
              <option value="5">Semester 5</option>
              <option value="6">Semester 6</option>
              <option value="7">Semester 7</option>
              <option value="8">Semester 8</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <select defaultValue="" id="res-subject" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}} required>
              <option value="" disabled>Select Subject ▼</option>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
            </select>
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Marks Obtained *</label>
            <input type="number" id="res-marks" className="form-input" placeholder="e.g. 85" min="0" max="100" required style={{paddingLeft: "1rem", width: "100%"}} />
          </div>
          <div className="form-group">
            <label className="form-label">Max Marks *</label>
            <input type="number" id="res-max-marks" className="form-input" defaultValue="100" required style={{paddingLeft: "1rem", width: "100%"}} />
          </div>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Publishing Status *</label>
          <select defaultValue="PUBLISHED" id="res-status" className="form-select" style={{width: "100%", padding: "0.5rem", border: "1px solid var(--color-border)", borderRadius: "4px", fontFamily: "inherit"}} required>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="UNPUBLISHED">UNPUBLISHED (Hidden from student)</option>
          </select>
        </div>
      </form></>);

    openReactModal(
      "Add Examination Result",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Add Result',
          className: 'btn-primary',
          onClick: async () => {
            if (!state.active) return;
            const studentId = field('res-student');
            const semester = field('res-sem');
            const subjectId = field('res-subject');
            const marks = field('res-marks');
            const maxMarks = field('res-max-marks');
            const status = field('res-status');

            try {
              await ExamResultService.createResult({
                studentId, semester, subjectId, marks, maxMarks, status
              }, user);
              UIService.showToast("Result record saved successfully!", "success");
              UIService.closeModal();
              if(state.active)await fetchData();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  async function publishResult(id:string) {
    const user = authService.getCurrentUser();
    try {
      await ExamResultService.publishResult(id, user);
      UIService.showToast("Result published to student portal.", "success");
      if(state.active)await fetchData();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
    }
  }

  function unpublishResult(id:string) {
    const user = authService.getCurrentUser();
    UIService.showConfirm("Unpublish Exam Result?", "This result will no longer be visible to students. Are you sure you want to unpublish it?", async () => {
      try {
        await ExamResultService.unpublishResult(id, user);
        UIService.showToast("Exam result unpublished successfully.", "success");
        if(state.active)await fetchData();
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      }
    });
  }

  function deleteResult(id:string) {
    const user = authService.getCurrentUser();
    UIService.showConfirm("Delete Result", "Are you sure you want to delete this result entry?", async () => {
      try {
        await ExamResultService.deleteResult(id, user);
        UIService.showToast("Result entry deleted.", "info");
        if(state.active)await fetchData();
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      }
    });
  }
    const user = authService.getCurrentUser();
    if (!user) return (<><div>Please log in.</div></>);

    if (state.hasError) {
      return (<><div className="page-header" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
            EXAMINATION RESULTS
          </h1>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <Icon name="alert-triangle" style={{width: "48px", height: "48px", color: "var(--color-danger)", marginBottom: "1rem"}} />
          <h2 style={{fontSize: "1.5rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>Unable to load examination results.</h2>
          <p style={{color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>There was an error connecting to the server. Please try again.</p>
          <button className="btn btn-primary" data-action="ExamResultsView.fetchData" onClick={() => { fetchData() }}>
            <Icon name="refresh-cw" style={{width: "18px", height: "18px", marginRight: "8px"}} /> Try Again
          </button>
        </div></>);
    }

    if (state.profileMissing) {
      return (<><div className="page-header" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
            EXAMINATION RESULTS
          </h1>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <Icon name="user-x" style={{width: "48px", height: "48px", color: "var(--color-warning)", marginBottom: "1rem"}} />
          <h2 style={{fontSize: "1.5rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>Student profile could not be found.</h2>
          <p style={{color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>Your account is not linked to a valid student profile.</p>
          <button className="btn btn-primary" data-action="ExamResultsView.fetchData" onClick={() => { fetchData() }}>
            <Icon name="refresh-cw" style={{width: "18px", height: "18px", marginRight: "8px"}} /> Try Again
          </button>
        </div></>);
    }

    if (state.loading) {
      return (<><div className="page-header" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
            EXAMINATION RESULTS
          </h1>
        </div>
        <div className="glass-panel" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "40px", height: "40px", border: "4px solid var(--glass-border)", borderTopColor: "var(--color-primary)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1.5rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Loading examination results...</p>
        </div></>);
    }

    if (user.role === 'STUDENT') {
      return renderStudentView(user);
    } else if (AuthorizationService.isAcademicStaff(user)) {
      return renderFacultyView(user);
    } else {
      return renderAdminView(user);
    }
}

const printStyles=`
        .result-print-area { display: block; }
        
        .result-summary-cards {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.5rem;
          margin-bottom: 1.5rem;
        }
        
        .result-summary-card {
          background: #fff;
          border-radius: 12px;
          border: 1px solid var(--color-border);
          padding: 1.25rem;
          display: flex;
          flex-direction: column;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        }
        
        .result-summary-title {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--color-text-muted);
          font-weight: 700;
          margin-bottom: 0.5rem;
        }
        
        .result-summary-val {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--color-navy-dark);
          margin-bottom: 0.25rem;
        }
        
        .result-summary-sub {
          font-size: 0.8rem;
          color: var(--color-text-light);
        }
        
        .result-table th, .result-table td {
          padding: 12px 16px;
          border-bottom: 1px solid var(--color-border);
        }
        
        @media (max-width: 992px) {
          .result-summary-cards { grid-template-columns: repeat(2, 1fr); }
        }
        
        @media (max-width: 600px) {
          .result-summary-cards { grid-template-columns: 1fr; }
        }

        /* PRINT CSS FOR RESULT */
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          html, body {
            width: 210mm;
            height: 297mm;
            margin: 0;
            padding: 0;
            background: #fff !important;
          }
          * { box-sizing: border-box; }
          body > :not(#view-container),
          .sidebar, .navbar, .sidebar-overlay, .page-header, .no-print { 
            display: none !important; 
          }
          
          #app, #view-container, .main-layout, .main-wrapper, .main-content {
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            height: 100% !important;
            overflow: visible !important;
            background: #fff !important;
          }

          .result-print-area {
            display: block !important;
            width: 100% !important;
            max-width: 190mm !important;
            margin: 0 auto;
            padding: 0;
            background: #fff !important;
            box-shadow: none !important;
            border: none !important;
          }
          
          .result-summary-cards { gap: 10px; margin-bottom: 15px; }
          .result-summary-card { padding: 10px; border: 1px solid #ccc; box-shadow: none; border-radius: 4px; }
          .result-summary-val { font-size: 1.25rem; }
          
          table.result-table { width: 100% !important; table-layout: auto; border-collapse: collapse; }
          .result-table th, .result-table td { border: 1px solid #ccc !important; padding: 8px !important; }
          
          .glass-panel, .card {
            box-shadow: none !important;
            border: 1px solid #000 !important;
            border-radius: 4px !important;
            background: transparent !important;
          }
          
          /* Force page breaks properly */
          .result-print-area { page-break-inside: avoid; }
        }
      `
