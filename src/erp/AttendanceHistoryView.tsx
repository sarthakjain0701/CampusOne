import { useReducer, useLayoutEffect, useState } from 'react'
import { router } from '../routing/router'
import { Icon } from '../ui/Icon'

type SessionRow = {classId:string;subjectId:string;date:string;present:number;absent:number;total:number}
type SubjectGroup = {subjectId:string; name:string; code:string; records:DocumentFields[]}
const display=(value:unknown)=>String(value ?? '')

type StudentHistory={
  key:string
  studentProfile:DocumentFields|null
  attendance:DocumentFields[]
  subjects:DocumentFields[]
  allSubjects:DocumentFields[]
  selectedSemester:string|null
}
let studentHistory:StudentHistory|undefined
export function resetStudentHistory(){studentHistory=undefined}

export function AttendanceHistoryView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    attendance:[] as DocumentFields[], classes:[] as DocumentFields[], subjects:[] as DocumentFields[],
    allSubjects:[] as DocumentFields[],sessions:[] as SessionRow[],studentProfile:null as DocumentFields|null,
    selectedSemester:null as string|null, expandedSubjectId:null as string|null, searchQuery:'',
    error:null as string|null,_loadedForKey:null as string|null,_isFetching:false,loading:true,active:false
  }))
  useLayoutEffect(()=>{
    state.active=true
    let cancelled=false
    queueMicrotask(()=>{
      if(cancelled || router.currentView!=='attendance-history')return
      void fetchData()
    })
    return ()=>{state.active=false; cancelled=true}
  },[state])
  function filterTable(query:string) {
    const q=query.toLowerCase()
    document.querySelectorAll<HTMLElement>('#history-table tbody tr').forEach(row=>{
      row.style.display=row.innerText.toLowerCase().includes(q)?'':'none'
    })
  }
  async function fetchData(){
    if (state._isFetching) return;
    state._isFetching = true;
    try {
      const user = authService.getCurrentUser();
      if (!user) {
        state.loading = false;
        state._isFetching = false;
        return;
      }

      const key = `${user.role}:${(user.uid || user.id || user.email || '').toLowerCase()}`;
      state.error = null;

      if (user.role === 'STUDENT') {
        const current=()=>state.active && router.currentView==='attendance-history' && authService.getCurrentUser()?.uid===user.uid
        if(studentHistory?.key===key){
          Object.assign(state,studentHistory,{loading:false,_isFetching:false,_loadedForKey:key})
          refresh()
          return
        }
        let studentProfile = null;
        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          studentProfile = await studentService.resolveStudentProfile(user);
        }

        if(!current())return
        const attendance = await attendanceService.getAttendance(user);
        if(!current())return
        let subjects:DocumentFields[] = [];
        if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
          subjects = await subjectService.getSubjectsFromFirestore();
        }

        const dept = studentProfile && studentProfile.department;
        const sem = studentProfile && studentProfile.semester;
        const recordSubjectIds = new Set((attendance || []).map(r => r.subjectId).filter(Boolean));
        const studentSubjects = (subjects || []).filter(s => {
          if (recordSubjectIds.has(s.id)) return true;
          if (dept && sem) return s.department === dept && Number(s.semester) === Number(sem);
          return false;
        });

        if(!current())return
        state.studentProfile = studentProfile || null;
        state.allSubjects = subjects || [];
        if (state.selectedSemester === null) {
          const curSem = studentProfile && (studentProfile.currentSemester || studentProfile.semester);
          state.selectedSemester = curSem ? String(curSem) : 'ALL';
        }
        state.attendance = attendance || [];
        state.subjects = studentSubjects;
        // Preserve the original per-session student history cache. Do not
        // cache transient loads, errors or data for a retired account.
        studentHistory={key,studentProfile:state.studentProfile,attendance:state.attendance,
          subjects:state.subjects,allSubjects:state.allSubjects,selectedSemester:state.selectedSemester}

        state.loading = false;
        state._loadedForKey = key;
        state._isFetching = false;
        if(state.active)refresh();
        return;
      }

      const staffCurrent = () => state.active && router.currentView === 'attendance-history' && authService.getCurrentUser()?.uid === user.uid;
      const attendance = await attendanceService.getAttendance(user);
      if (!staffCurrent()) return;
      let classes:DocumentFields[] = (typeof classService !== 'undefined' && classService.getClassesFromFirestore)
        ? await classService.getClassesFromFirestore()
        : [];
      if (!staffCurrent()) return;
      let subjects:DocumentFields[] = (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore)
        ? await subjectService.getSubjectsFromFirestore()
        : [];
      if (!staffCurrent()) return;

      if (AuthorizationService.isAcademicStaff(user)) {
        const authorizedClassIds = await AuthorizationService.getAuthorizedClassIds(user);
        const authorizedSubjectIds = await AuthorizationService.getAuthorizedSubjectIds(user);
        if (!staffCurrent()) return;

        classes = classes.filter(c => authorizedClassIds.includes(c.id));
        subjects = subjects.filter(s => authorizedSubjectIds.includes(s.id));
      }

      // Group raw attendance records by session (Class + Subject + Date)
      const sessionsMap:Record<string,SessionRow> = {};
      attendance.forEach(rec => {
        const sessionKey = `${rec.classId}_${rec.subjectId}_${rec.date}`;
        if (!sessionsMap[sessionKey]) {
          sessionsMap[sessionKey] = {
            classId: rec.classId,
            subjectId: rec.subjectId,
            date: rec.date,
            present: 0,
            absent: 0,
            total: 0
          };
        }
        sessionsMap[sessionKey].total++;
        if (rec.status === 'PRESENT') sessionsMap[sessionKey].present++;
        else sessionsMap[sessionKey].absent++;
      });

      state.attendance = attendance;
      state.classes = classes;
      state.subjects = subjects;
      state.sessions = Object.values(sessionsMap);
      state.loading = false;
      state._loadedForKey = key;
      state._isFetching = false;

      if(state.active)refresh();
    } catch (err) {
      state.error = (err instanceof Error ? err.message : String(err)) || "Unable to load attendance history.";
      state.loading = false;
      state._isFetching = false;
      if(state.active) UIService.showToast(state.error, "danger");
      if(state.active)refresh();
    }
  }
  function toggleSubjectHistory(subjectId:string) {
    state.expandedSubjectId = (state.expandedSubjectId === subjectId) ? null : subjectId;
    if(state.active)refresh();
  }

  function filterStudentSubjects(query:string) {
    state.searchQuery = query || '';
    if(state.active)refresh();
  }

  function selectStudentSemester(semValue:string) {
    state.selectedSemester = semValue || 'ALL';
    if(studentHistory?.key===state._loadedForKey && studentHistory)studentHistory.selectedSemester=state.selectedSemester
    state.expandedSubjectId = null;
    if(state.active)refresh();
  }

  function retryStudentLoad() {
    resetStudentHistory()
    state.loading = true;
    state.error = null;
    state._loadedForKey = null;
    refresh(); void fetchData();
  }
  const student=authService.getCurrentUser()?.role==='STUDENT'
    const user = authService.getCurrentUser();
    if (!user) return (<><div>Please log in.</div></>);

    if (user.role === 'STUDENT') {
      return renderStudentSubjectWiseView();
    }

    if (state.loading) {
      return (<><div className="page-header">
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Attendance History & Logs</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Review submitted attendance sessions and filter records. {AuthorizationService.isAcademicStaff(user) ? (<><strong style={{color: "var(--color-primary)"}}>(Faculty Scope: Assigned Subjects Only)</strong></>) : ''}
          </p>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading history...</p>
        </div></>);
    }

    if (state.error) {
      return (<><div className="page-header">
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Attendance History & Logs</h1>
        </div>
        <div className="card" style={{padding: "2.5rem", textAlign: "center"}}>
          <p style={{color: "#DC2626", fontWeight: "700", marginBottom: "1rem"}}>{display(state.error)}</p>
          <button type="button" className="btn-primary" data-action="AttendanceHistoryView.retryStudentLoad" onClick={() => { retryStudentLoad() }}>Retry</button>
        </div></>);
    }

    const { classes, subjects, sessions } = state;

    return (<><div className="page-header">
        <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Attendance History & Logs</h1>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
          Review submitted attendance sessions and filter records. {AuthorizationService.isAcademicStaff(user) ? (<><strong style={{color: "var(--color-primary)"}}>(Faculty Scope: Assigned Subjects Only)</strong></>) : ''}
        </p>
      </div>

      <div className="toolbar" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem"}}>
        <div className="filter-group" style={{display: "flex", gap: "0.75rem", flexWrap: "wrap"}}>
          <input type="text" className="search-input" style={{width: "240px", background: "white", fontSize: "0.85rem"}} placeholder="Filter by date or class..." data-action="AttendanceHistoryView.filterTable" onKeyUp={event => { filterTable(event.currentTarget.value) }} />
          <select className="form-select" style={{fontSize: "0.85rem", fontWeight: "600"}}>
            <option value="">All Assigned Classes</option>
            {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <select className="form-select" style={{fontSize: "0.85rem", fontWeight: "600"}}>
            <option value="">All Assigned Subjects</option>
            {subjects.map(s => (<option key={s.id} value={s.id}>{s.name}</option>))}
          </select>
        </div>

        <div>
          {!student ? (<><button className="btn-primary" data-action="router.navigateTo" onClick={() => { router.navigateTo('mark-attendance') }} >
            <Icon name="plus" style={{width: "16px", height: "16px", display: "inline"}} /> Mark New Attendance
          </button></>) : ''}
        </div>
      </div>

      <div className="table-container">
        <table className="data-table" id="history-table" style={{width: "100%", borderCollapse: "collapse"}}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Class</th>
              <th>Subject</th>
              <th style={{textAlign: "center"}}>Present</th>
              <th style={{textAlign: "center"}}>Absent</th>
              <th style={{textAlign: "center"}}>Total Students</th>
              <th style={{textAlign: "center"}}>Attendance %</th>
              <th style={{textAlign: "center"}}>Status</th>
              <th style={{textAlign: "center"}}>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (<><tr>
                <td colSpan={9} style={{textAlign: "center"}}>
                  <Icon name="calendar-x" style={{fontSize: "2rem", color: "var(--color-text-light)"}} />
                  <p style={{marginTop: "0.5rem", color: "var(--color-text-muted)"}}>No attendance sessions recorded for your assigned subjects.</p>
                </td>
              </tr></>) : sessions.map(s => {
              const cls = classes.find(c => c.id === s.classId);
              const sub = subjects.find(sub => sub.id === s.subjectId);
              const pct = Math.round((s.present / s.total) * 100);
              const formattedDate = new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
              return (<tr key={JSON.stringify([s.classId,s.subjectId,s.date])}>
                  <td><strong>{formattedDate}</strong></td>
                  <td><span className="status-badge active">{cls ? cls.name : s.classId}</span></td>
                  <td>{sub ? sub.name : s.subjectId}</td>
                  <td style={{textAlign: "center"}}>{s.present}</td>
                  <td style={{textAlign: "center"}}>{s.absent}</td>
                  <td style={{textAlign: "center"}}>{s.total}</td>
                  <td style={{textAlign: "center"}}><strong>{pct}%</strong></td>
                  <td style={{textAlign: "center"}}>
                    <span className={`status-badge ${pct >= 75 ? 'present' : pct >= 65 ? 'warning' : 'absent'}`}>
                      {pct >= 75 ? 'Good' : pct >= 65 ? 'Warning' : 'Low'}
                    </span>
                  </td>
                  <td style={{textAlign: "center"}}>
                    <div style={{display: "flex", gap: "0.5rem", justifyContent: "center"}}>
                      <button className="btn-secondary btn-sm" data-action="router.navigateTo" onClick={() => { router.navigateTo('mark-attendance', { classId: s.classId, subjectId: s.subjectId, date: s.date, mode: 'VIEW' }) }}>
                        <Icon name="eye" style={{width: "14px", height: "14px", display: "inline"}} /> View
                      </button>
                      {!student ? (<><button className="btn-primary btn-sm" data-action="router.navigateTo" onClick={() => { router.navigateTo('mark-attendance', { classId: s.classId, subjectId: s.subjectId, date: s.date, mode: 'EDIT' }) }}>
                        <Icon name="edit-2" style={{width: "14px", height: "14px", display: "inline"}} /> Edit
                      </button></>) : ''}
                    </div>
                  </td>
                </tr>);
            })}
          </tbody>
        </table>
      </div></>);

  function renderStudentSubjectWiseView() {
    const fromLms = Boolean(router.isAttendanceOpenedFromLms());
    const lmsBackBtnHtml = fromLms ? (<><button
        type="button"
        className="btn-secondary btn-sm"
        aria-label="Back to LMS Dashboard"
        data-action="router.returnFromAttendanceToLms" onClick={() => { router.returnFromAttendanceToLms() }}
        style={{display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "0.5rem", fontWeight: "700"}}
      >
        <Icon name="arrow-left" style={{width: "15px", height: "15px"}} aria-hidden="true" />
        <span>Back to LMS Dashboard</span>
      </button></>) : '';

    if (state.loading) {
      return (<><div className="page-header">
          <div>
            {lmsBackBtnHtml}
            <h1 style={{fontSize: "1.55rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.2rem 0"}}>Subject-Wise Attendance</h1>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.88rem", margin: "0"}}>Organised attendance summary and lecture logs per subject.</p>
          </div>
        </div>
        <div className="card" style={{padding: "2.5rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "34px", height: "34px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "0.75rem", color: "var(--color-text-muted)"}}>Loading subject-wise attendance...</p>
        </div></>);
    }

    if (state.error) {
      return (<><div className="page-header">
          <div>
            {lmsBackBtnHtml}
            <h1 style={{fontSize: "1.55rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.2rem 0"}}>Subject-Wise Attendance</h1>
          </div>
        </div>
        <div className="card" style={{padding: "2.5rem", textAlign: "center"}}>
          <p style={{color: "#DC2626", fontWeight: "700", marginBottom: "1rem"}}>{display(state.error)}</p>
          <button type="button" className="btn-primary" data-action="AttendanceHistoryView.retryStudentLoad" onClick={() => { retryStudentLoad() }}>Retry</button>
        </div></>);
    }

    const q = (state.searchQuery || '').trim().toLowerCase();
    const curSem = state.studentProfile ? Number(state.studentProfile.currentSemester || state.studentProfile.semester || 0) : 0;
    const selSem = state.selectedSemester || (curSem ? String(curSem) : 'ALL');
    const allAttendance = state.attendance || [];
    const subjectsList = state.allSubjects || state.subjects || [];

    const hasUntagged = allAttendance.some(rec => {
      if (rec.semester !== undefined && rec.semester !== null && rec.semester !== '') return false;
      const sub = subjectsList.find(s => s.id === rec.subjectId);
      return !(sub && sub.semester !== undefined && sub.semester !== null);
    });

    const knownSemesters = new Set<number>();
    if (curSem > 0) {
      for (let i = 1; i <= curSem; i++) knownSemesters.add(i);
    }
    allAttendance.forEach(rec => {
      if (rec.semester !== undefined && rec.semester !== null && rec.semester !== '') {
        knownSemesters.add(Number(rec.semester));
      }
    });
    const sortedSemesters = Array.from(knownSemesters).toSorted((a, b) => a - b);

    // Filter records strictly by selected semester (never guess untagged records!)
    const scopedRecords = allAttendance.filter(rec => {
      if (selSem === 'ALL') return true;
      const sub = subjectsList.find(s => s.id === rec.subjectId);
      const effectiveSem = (rec.semester !== undefined && rec.semester !== null && rec.semester !== '')
        ? Number(rec.semester)
        : (sub && sub.semester !== undefined && sub.semester !== null ? Number(sub.semester) : null);
      if (selSem === 'LEGACY') return effectiveSem === null;
      return effectiveSem === Number(selSem);
    });

    const dept = state.studentProfile && state.studentProfile.department;
    const bySubject = new Map<string,SubjectGroup>();
    subjectsList.forEach(s => {
      const subSem = s.semester !== undefined && s.semester !== null ? Number(s.semester) : null;
      const matchesDept = !dept || s.department === dept;
      const matchesSem = selSem === 'ALL' ? true : (selSem === 'LEGACY' ? false : subSem === Number(selSem));
      if (matchesDept && matchesSem) {
        bySubject.set(s.id, { subjectId: s.id, name: s.name || s.id, code: s.code || 'SUB', records: [] });
      }
    });
    scopedRecords.forEach(rec => {
      const sid = rec.subjectId || 'UNKNOWN';
      if (!bySubject.has(sid)) {
        const subMeta = subjectsList.find(s => s.id === sid);
        bySubject.set(sid, {
          subjectId: sid,
          name: (subMeta && subMeta.name) || rec.subjectName || sid,
          code: (subMeta && subMeta.code) || rec.subjectCode || 'SUB',
          records: []
        });
      }
      bySubject.get(sid)!.records.push(rec);
    });

    const summaries = Array.from(bySubject.values()).map(entry => {
      const sortedRecords = entry.records.toSorted((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      const total = sortedRecords.length;
      const present = sortedRecords.filter(r => r.status === 'PRESENT').length;
      const absent = total - present;
      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
      return { subjectId: entry.subjectId, name: entry.name, code: entry.code, total, present, absent, percentage, records: sortedRecords };
    }).toSorted((a, b) => a.name.localeCompare(b.name));

    const filtered = q
      ? summaries.filter(s => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      : summaries;

    const totalConducted = summaries.reduce((sum, s) => sum + s.total, 0);
    const totalAttended = summaries.reduce((sum, s) => sum + s.present, 0);
    const totalMissed = totalConducted - totalAttended;
    const overallPct = totalConducted > 0 ? Math.round((totalAttended / totalConducted) * 100) : 0;
    const isHistorical = curSem > 0 && selSem !== 'ALL' && selSem !== 'LEGACY' && Number(selSem) < curSem;

    return (<><div className="page-header">
        <div>
          {lmsBackBtnHtml}
          <h1 style={{fontSize: "1.55rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.2rem 0"}}>Subject-Wise Attendance</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.88rem", margin: "0"}}>
            Organised breakdown across {summaries.length} subjects.
            {isHistorical ? (<><span className="status-badge active" style={{marginLeft: "6px"}}>Historical Semester (Read-Only)</span></>) : ''}
          </p>
        </div>
        <div style={{display: "flex", gap: "0.65rem", flexWrap: "wrap", alignItems: "center"}}>
          <select className="form-control" aria-label="Select semester" value={selSem} data-action="AttendanceHistoryView.selectStudentSemester" onChange={event => { selectStudentSemester(event.currentTarget.value) }} style={{minWidth: "155px", fontWeight: "600"}}>
            {sortedSemesters.map(sem => (<option key={sem} value={sem}>Semester {sem}{sem === curSem ? ' (Current)' : ''}</option>))}
            <option value="ALL">All Semesters</option>
            {hasUntagged ? (<><option value="LEGACY">Legacy / Unspecified</option></>) : ''}
          </select>
          <div className="search-box" style={{maxWidth: "260px", flex: "1 1 200px"}}>
            <Icon name="search" />
            <input type="search" className="search-input" placeholder="Filter by subject name or code..." value={display(state.searchQuery || '')} data-action="AttendanceHistoryView.filterStudentSubjects" onChange={event => { filterStudentSubjects(event.currentTarget.value) }} />
          </div>
        </div>
      </div>

      <section className="stu-stats-grid" aria-label="Overall Attendance Totals">
        <article className="stu-stat-card stu-stat-card--sky">
          <div className="stu-stat-top">
            <span className="stu-stat-label">Overall Rate</span>
            <span className="stu-stat-icon" aria-hidden="true"><Icon name="percent" /></span>
          </div>
          <div className="stu-stat-value">{totalConducted > 0 ? `${overallPct}%` : '—'}</div>
          <div className="stu-stat-note">{totalConducted === 0 ? 'No sessions recorded' : (overallPct >= 75 ? 'Meets 75% requirement' : 'Below 75% threshold')}</div>
        </article>
        <article className="stu-stat-card stu-stat-card--lavender">
          <div className="stu-stat-top">
            <span className="stu-stat-label">Classes Conducted</span>
            <span className="stu-stat-icon" aria-hidden="true"><Icon name="calendar" /></span>
          </div>
          <div className="stu-stat-value">{totalConducted}</div>
          <div className="stu-stat-note">Across {summaries.length} subjects</div>
        </article>
        <article className="stu-stat-card stu-stat-card--mint">
          <div className="stu-stat-top">
            <span className="stu-stat-label">Classes Attended</span>
            <span className="stu-stat-icon" aria-hidden="true"><Icon name="check-circle-2" /></span>
          </div>
          <div className="stu-stat-value">{totalAttended}</div>
          <div className="stu-stat-note">Present sessions</div>
        </article>
        <article className="stu-stat-card stu-stat-card--gold">
          <div className="stu-stat-top">
            <span className="stu-stat-label">Classes Missed</span>
            <span className="stu-stat-icon" aria-hidden="true"><Icon name="x-circle" /></span>
          </div>
          <div className="stu-stat-value">{totalMissed}</div>
          <div className="stu-stat-note">Absent sessions</div>
        </article>
      </section>

      {filtered.length === 0 ? (<><div className="stu-state-box">
          <div style={{fontWeight: "700", color: "#071D49", marginBottom: "4px"}}>No subject attendance records found.</div>
          <div style={{fontSize: "0.84rem"}}>Subject-wise statistics will appear once faculty record sessions for your semester subjects.</div>
        </div></>) : (<><div className="stu-subj-att-grid">
          {filtered.map(sub => {
            const isExpanded = state.expandedSubjectId === sub.subjectId;
            const panelId = `subj-history-${sub.subjectId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            const statusClass = sub.total === 0 ? 'not-marked' : (sub.percentage >= 75 ? 'present' : (sub.percentage >= 65 ? 'warning' : 'absent'));
            const statusText = sub.total === 0 ? 'No Sessions' : (sub.percentage >= 75 ? 'Good' : 'Low (<75%)');
            return (<article key={sub.subjectId} className="stu-subj-att-card">
                <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px"}}>
                  <div style={{minWidth: "0"}}>
                    <span className="stu-file-badge" style={{background: "#EFF6FF", color: "#1D4ED8", borderColor: "#BFDBFE"}}>{display(sub.code || 'SUB')}</span>
                    <h2 style={{margin: "6px 0 2px", fontSize: "0.98rem", fontWeight: "800", color: "#071D49"}}>{display(sub.name)}</h2>
                  </div>
                  <div style={{textAlign: "right", flexShrink: "0"}}>
                    <div style={{fontSize: "1.35rem", fontWeight: "800", color: sub.total === 0 ? '#64748B' : (sub.percentage >= 75 ? '#047857' : '#DC2626')}}>{sub.total > 0 ? `${sub.percentage}%` : '—'}</div>
                    <span className={`status-badge ${statusClass}`} style={{fontSize: "0.68rem"}}>{statusText}</span>
                  </div>
                </div>

                <div style={{width: "100%", height: "7px", background: "#E2E8F0", borderRadius: "999px", overflow: "hidden"}}>
                  <div style={{height: "100%", width: `${sub.percentage}%`, background: sub.percentage >= 75 ? '#10B981' : '#F59E0B', borderRadius: "999px"}}></div>
                </div>

                <div style={{display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", textAlign: "center", padding: "8px", borderRadius: "10px", background: "#F8FAFC", border: "1px solid #E2E8F0", fontSize: "0.8rem"}}>
                  <div><strong style={{display: "block", color: "#071D49", fontSize: "0.95rem"}}>{sub.total}</strong><span style={{color: "#64748B"}}>Conducted</span></div>
                  <div><strong style={{display: "block", color: "#047857", fontSize: "0.95rem"}}>{sub.present}</strong><span style={{color: "#64748B"}}>Attended</span></div>
                  <div><strong style={{display: "block", color: "#DC2626", fontSize: "0.95rem"}}>{sub.absent}</strong><span style={{color: "#64748B"}}>Missed</span></div>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-expanded={isExpanded ? 'true' : 'false'}
                  aria-controls={panelId}
                  style={{width: "100%", justifyContent: "center"}}
                  data-action="AttendanceHistoryView.toggleSubjectHistory" onClick={() => { toggleSubjectHistory(display(sub.subjectId)) }}
                >
                  <Icon name={isExpanded ? 'chevron-up' : 'history'} style={{width: "15px", height: "15px"}} aria-hidden="true" />
                  <span>{isExpanded ? 'Hide Attendance History' : `View History (${sub.records.length})`}</span>
                </button>

                <div id={panelId} className="stu-subj-history-panel" hidden={!(isExpanded)}>
                  {sub.records.length === 0 ? (<><div style={{textAlign: "center", fontSize: "0.82rem", color: "#64748B", padding: "8px 0"}}>No sessions recorded yet for this subject.</div></>) : (<><div className="table-container" role="region" aria-label={`${display(sub.name)} attendance log`} tabIndex={0}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th scope="col">Date</th>
                            <th scope="col">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sub.records.map(r => (<tr key={r.id}>
                              <td style={{whiteSpace: "nowrap"}}>{display(r.date || '—')}</td>
                              <td><span className={`status-badge ${r.status === 'PRESENT' ? 'present' : 'absent'}`}>{display(r.status || '—')}</span></td>
                            </tr>))}
                        </tbody>
                      </table>
                    </div></>)}
                </div>
              </article>);
          })}
        </div></>)}</>);

  }
}
