import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'

export function HallTicketView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
    loading:true,hasError:false,_isFetching:false,
    tickets:[] as DocumentFields[],selectedTicketId:null as string|null,
    ticket:null as DocumentFields|null,studentInfo:null as DocumentFields|null,examPeriod:null as DocumentFields|null
  }))
  useLayoutEffect(()=>{
    let cancelled=false
    let unsubscribe:(()=>void)|undefined
    state.active=true
    queueMicrotask(()=>{
      if(cancelled)return
      const user=authService.getCurrentUser()
      if(user?.role==='STUDENT'){
        unsubscribe=hallTicketService.subscribeStudentHallTickets(user,tickets=>{
          if(cancelled)return
          state.tickets=tickets || []
          _syncSelectedTicket()
          state.loading=false
          refresh()
        },'hall-ticket')
        void fetchData()
      }
    })
    return ()=>{cancelled=true;state.active=false;unsubscribe?.();}
  },[state])
  const display=(value:unknown)=>String(value ?? '')
  function _syncSelectedTicket() {
    if (!Array.isArray(state.tickets) || state.tickets.length === 0) {
      state.ticket = null;
      state.selectedTicketId = null;
      return;
    }
    if (state.selectedTicketId) {
      const found = state.tickets.find(t => t.id === state.selectedTicketId);
      if (found) {
        state.ticket = found;
        return;
      }
    }
    const publishedList = state.tickets.filter(t => t._isPublished);
    const chosen = publishedList[0] || state.tickets[0];
    state.ticket = chosen;
    state.selectedTicketId = chosen ? chosen.id : null;
  }

  function selectTicket(ticketId:string) {
    state.selectedTicketId = ticketId;
    _syncSelectedTicket();
    if(state.active)refresh();
  }

  async function fetchData() {
    if (state._isFetching) return;
    state._isFetching = true;
    state.loading = true;
    state.hasError = false;
    if(state.active)refresh();

    try {
      const fetchPromise = (async () => {
        const user = authService.getCurrentUser();
        if (!user || user.role !== 'STUDENT') {
          return false;
        }

        if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
          state.studentInfo = await studentService.resolveStudentProfile(user);
        }

        state.tickets = (typeof hallTicketService !== 'undefined' && hallTicketService.getStudentHallTickets)
          ? await hallTicketService.getStudentHallTickets(user)
          : [];

        _syncSelectedTicket();

        if (state.ticket && typeof ExamFormService !== 'undefined') {
          try {
            if (state.ticket.examId) {
              const periods = await ExamFormService.getExamPeriods();
              state.examPeriod = periods.find(p => p.id === state.ticket?.examId) || null;
            }
          } catch (_) {}
        }
        return true;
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
    } catch (e) {
      console.error('Hall Ticket fetchData error:', e);
      state.hasError = true;
      state.loading = false;
      state._isFetching = false;
      if(state.active)refresh();
    }
  }

  function renderHallTicket(user:SessionUser) {
    const si:DocumentFields = state.studentInfo || {};
    const t:DocumentFields = state.ticket || {};
    const isEligible = Boolean(t._isEligible && t.schedule);
    const sched = isEligible ? t.schedule : null;

    const candidateName = display((t.candidateName || si.name || user.name || '—').toUpperCase());
    const rollNumber = display(t.rollNumber || si.rollNumber || si.rollNo || '—');
    const enrollmentNo = display(t.enrollmentNumber || si.enrollmentNumber || t.registrationNumber || si.registrationNumber || '—');
    const programme = display(t.programme || si.programme || si.course || 'B.Tech');
    const branchDept = display(t.branch || t.department || si.department || '—');
    const section = display(t.section || si.section || '—');
    const semester = display(t.semester || si.currentSemester || si.semester || '—');
    const academicYear = display(t.academicYear || si.academicYear || '2025–26');
    const examName = display((sched && sched.examName) || (state.examPeriod && state.examPeriod.name) || 'End Semester Examination');

    const publishedTickets = (state.tickets || []).filter(tk => tk._isPublished);
    const semesterSelectorHtml = publishedTickets.length > 1 ? (<><select value={t.id} className="form-control" aria-label="Select examination semester hall ticket" data-action="HallTicketView.selectTicket" onChange={event => { selectTicket(event.currentTarget.value) }} style={{minWidth: "180px"}}>
        {publishedTickets.map(tk => (<option key={tk.id} value={display(tk.id)}>
            Semester {display(tk.semester || '—')} ({display(tk.academicYear || '—')})
          </option>))}
      </select></>) : '';

    // -----------------------------------------------------------------------
    // STATE A: LOCKED PREVIEW (feePaid !== true && adminApproved !== true)
    // Subjects, codes, dates, timings, hallTicketNo & Print/PDF strictly OMITTED
    // -----------------------------------------------------------------------
    if (!isEligible) {
      return (<><div className="no-print" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1.25rem"}}>
          <div>
            <h1 style={{fontSize: "1.65rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Hall Ticket (Locked Preview)</h1>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>Complete examination fee payment or obtain Admin approval to unlock your full Hall Ticket.</p>
          </div>
          {semesterSelectorHtml}
        </div>

        <div className="card" style={{maxWidth: "740px", margin: "0 auto 1.25rem", border: "1px solid #FCA5A5", background: "#FEF2F2", padding: "1rem 1.25rem"}}>
          <div style={{display: "flex", alignItems: "flex-start", gap: "0.75rem"}}>
            <Icon name="lock" style={{width: "22px", height: "22px", color: "#B91C1C", flexShrink: "0", marginTop: "2px"}} />
            <div>
              <div style={{fontWeight: "800", color: "#991B1B", fontSize: "0.98rem"}}>Hall Ticket Locked — Pending Eligibility Clearance</div>
              <p style={{margin: "4px 0 0", fontSize: "0.86rem", color: "#7F1D1D"}}>
                Your examination schedule, subject codes, dates, timings, and Print/PDF download controls remain restricted until examination fees are marked <strong>PAID</strong> or an Administrator grants <strong>Hall Ticket Approval</strong>.
              </p>
            </div>
          </div>
        </div>

        <div className="card" style={{maxWidth: "740px", margin: "0 auto"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #E2E8F0", paddingBottom: "0.85rem", marginBottom: "1rem"}}>
            <div>
              <div style={{fontSize: "0.75rem", fontWeight: "800", letterSpacing: "0.8px", textTransform: "uppercase", color: "#1D4ED8"}}>Poornima Group of College</div>
              <h2 style={{margin: "2px 0 0", fontSize: "1.15rem", fontWeight: "800", color: "#071D49"}}>Candidate Eligibility Preview</h2>
            </div>
            <span className="status-badge absent" style={{fontWeight: "800"}}>LOCKED</span>
          </div>

          <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.85rem", marginBottom: "1.25rem", fontSize: "0.9rem"}}>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Candidate Name</div><strong>{candidateName}</strong></div>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Roll Number</div><strong>{rollNumber}</strong></div>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Enrollment / Reg. No.</div><strong>{enrollmentNo}</strong></div>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Programme &amp; Branch</div><strong>{programme} — {branchDept}</strong></div>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Semester / Section</div><strong>Semester {semester} (Sec {section})</strong></div>
            <div><div style={{fontSize: "0.72rem", color: "#64748B", textTransform: "uppercase", fontWeight: "700"}}>Academic Year</div><strong>{academicYear}</strong></div>
          </div>

          <div style={{border: "1px solid #E2E8F0", borderRadius: "8px", padding: "0.9rem 1.1rem", background: "#FFFBEB"}}>
            <h3 style={{margin: "0 0 0.5rem", fontSize: "0.88rem", fontWeight: "800", color: "#92400E", textTransform: "uppercase"}}>General Examination Instructions</h3>
            <ol style={{margin: "0", paddingLeft: "1.2rem", fontSize: "0.84rem", color: "#475569", lineHeight: "1.55"}}>
              <li>Candidates must carry an unlocked Hall Ticket and a valid College ID Card to every examination.</li>
              <li>Report to the examination hall at least 30 minutes before commencement.</li>
              <li>Mobile phones, smartwatches, and unauthorized electronic devices are strictly prohibited.</li>
              <li>Malpractice of any form will result in disciplinary action per university rules.</li>
            </ol>
          </div>
        </div></>);
    }

    // -----------------------------------------------------------------------
    // STATE B: UNLOCKED & PUBLISHED FULL A4 HALL TICKET
    // -----------------------------------------------------------------------
    const hallTicketNo = display(sched.hallTicketNo || `HT-${new Date().getFullYear()}-${rollNumber}`);
    const subjectList:DocumentFields[] = Array.isArray(sched.subjects) ? sched.subjects : [];
    const examStartDate = sched.startDate
      ? new Date(sched.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'TBA';

    const theorySubjects = subjectList.filter(s => !s.isLab && !String(s.type || '').toLowerCase().includes('lab') && !String(s.type || '').toLowerCase().includes('practical'));
    const practicalSubjects = subjectList.filter(s => s.isLab || String(s.type || '').toLowerCase().includes('lab') || String(s.type || '').toLowerCase().includes('practical'));

    const buildRows = (list:DocumentFields[], emptyMsg:string) => {
      if (list.length === 0) {
        return (<><tr><td colSpan={5} style={{border: "1px solid #ccc", padding: "8px", textAlign: "center", fontSize: "10.5px", color: "#888", fontStyle: "italic"}}>{emptyMsg}</td></tr></>);
      }
      return list.map((s, i) => (<tr key={i} style={{background: i % 2 === 0 ? '#fff' : '#f4f6ff'}}>
          <td style={{border: "1px solid #ccc", padding: "4px 5px", textAlign: "center", fontSize: "10px"}}>{i + 1}</td>
          <td style={{border: "1px solid #ccc", padding: "4px 6px", fontSize: "10px", fontWeight: "700", fontFamily: "monospace", whiteSpace: "nowrap"}}>{display(s.code || '—')}</td>
          <td style={{border: "1px solid #ccc", padding: "4px 6px", fontSize: "10px"}}>{display(s.name || '—')}</td>
          <td style={{border: "1px solid #ccc", padding: "4px 5px", textAlign: "center", fontSize: "10px", whiteSpace: "nowrap"}}>{display(s.date || examStartDate)}</td>
          <td style={{border: "1px solid #ccc", padding: "4px 5px", textAlign: "center", fontSize: "10px", whiteSpace: "nowrap"}}>{display(s.time || '10:00 AM')}</td>
        </tr>));
    };

    const theoryRows = buildRows(theorySubjects, 'No Theory Subjects');
    const practicalRows = buildRows(practicalSubjects, 'No Practical Subjects');

    const photoSrc = t.photoUrl || si.photoUrl || si.photo || null;
    const photoHtml = photoSrc
      ? (<><img src={display(photoSrc)} alt="Student Photo" style={{width: "100%", height: "100%", objectFit: "cover"}} /></>)
      : (<><div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "#aaa", gap: "4px"}}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg><span style={{fontSize: "10px", letterSpacing: "0.5px"}}>PHOTO</span></div></>);

    return (<><style>{printStyles}</style>

      <div className="no-print" style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Hall Ticket</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>Download and print your verified examination hall ticket.</p>
        </div>
        <div style={{display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center"}}>
          {semesterSelectorHtml}
          <button className="btn btn-secondary" data-action="window.print" onClick={() => { window.print() }} style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
            <Icon name="download" style={{width: "16px", height: "16px"}} /> Save as PDF
          </button>
          <button className="btn btn-primary" data-action="window.print" onClick={() => { window.print() }} style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
            <Icon name="printer" style={{width: "16px", height: "16px"}} /> Print Hall Ticket
          </button>
        </div>
      </div>

      <div className="ht-wrap">
        <div className="ht-inner">
          <div className="ht-header">
            <img className="ht-logo" src="assets/logo/poornima_logo_transparent.png" alt="Poornima Logo" onError={event=>{event.currentTarget.style.display='none'}} />
            <div className="ht-title-block">
              <p className="ht-college-name">Poornima Group of College</p>
              <p className="ht-doc-title">Examination Hall Ticket</p>
              <p className="ht-exam-title">{examName} &nbsp;|&nbsp; Academic Year: {academicYear}</p>
            </div>
            <div style={{textAlign: "right", fontSize: "10px", flexShrink: "0"}}>
              <div style={{fontWeight: "bold", color: "#555"}}>Hall Ticket No.</div>
              <div style={{fontFamily: "monospace", fontWeight: "900", fontSize: "11px", color: "#1a237e"}}>{hallTicketNo}</div>
            </div>
          </div>

          <div className="ht-student-section">
            <div style={{flex: "1"}}>
              <div style={{fontSize: "10px", fontWeight: "900", textTransform: "uppercase", letterSpacing: "1px", color: "#1a237e", marginBottom: "6px"}}>Student Information</div>
              <table className="ht-info-table">
                <tr>
                  <td>Candidate Name:</td>
                  <td><strong>{candidateName}</strong></td>
                  <td style={{paddingLeft: "16px"}}>Programme:</td>
                  <td>{programme}</td>
                </tr>
                <tr>
                  <td>Roll Number:</td>
                  <td>{rollNumber}</td>
                  <td style={{paddingLeft: "16px"}}>Section:</td>
                  <td>{section}</td>
                </tr>
                <tr>
                  <td>Enrollment / Reg.:</td>
                  <td><strong>{enrollmentNo}</strong></td>
                  <td style={{paddingLeft: "16px"}}>Semester:</td>
                  <td>{semester}</td>
                </tr>
                <tr>
                  <td>Branch / Dept.:</td>
                  <td colSpan={3}>{branchDept}</td>
                </tr>
              </table>
            </div>
            <div className="ht-photo-col">
              <div className="ht-photo-box">{photoHtml}</div>
              <div className="ht-sig-box">Student Signature</div>
            </div>
          </div>

          <div className="ht-section-label">Examination Schedule</div>
          <div className="ht-schedule-row">
            <div className="ht-schedule-panel">
              <div className="ht-panel-header ht-panel-theory">Theory Subjects</div>
              <table className="ht-schedule-table">
                <thead>
                  <tr>
                    <th className="ht-theory-th" style={{width: "28px"}}>#</th>
                    <th className="ht-theory-th" style={{width: "72px"}}>Code</th>
                    <th className="ht-theory-th">Subject Name</th>
                    <th className="ht-theory-th" style={{width: "68px"}}>Date</th>
                    <th className="ht-theory-th" style={{width: "60px"}}>Time</th>
                  </tr>
                </thead>
                <tbody>{theoryRows}</tbody>
              </table>
            </div>
            <div className="ht-schedule-panel">
              <div className="ht-panel-header ht-panel-practical">Practical Subjects</div>
              <table className="ht-schedule-table">
                <thead>
                  <tr>
                    <th className="ht-practical-th" style={{width: "28px"}}>#</th>
                    <th className="ht-practical-th" style={{width: "72px"}}>Code</th>
                    <th className="ht-practical-th">Subject Name</th>
                    <th className="ht-practical-th" style={{width: "68px"}}>Date</th>
                    <th className="ht-practical-th" style={{width: "60px"}}>Time</th>
                  </tr>
                </thead>
                <tbody>{practicalRows}</tbody>
              </table>
            </div>
          </div>

          <div className="ht-instructions">
            <h4>Important Instructions to Candidates</h4>
            <ol>
              <li>Candidates must carry this Hall Ticket and a valid College ID Card to every examination.</li>
              <li>Report to the examination hall at least <strong>30 minutes</strong> before commencement.</li>
              <li>No candidate will be admitted to the hall after 30 minutes from the scheduled start time.</li>
              <li>Mobile phones, smartwatches, and electronic devices are strictly prohibited inside the hall.</li>
              <li>Malpractice of any form will result in immediate cancellation and disciplinary action per university rules.</li>
            </ol>
          </div>

          <div className="ht-footer">
            <div className="ht-sig-line"><div>&nbsp;</div>Candidate Signature</div>
            <div className="ht-sig-line"><div>&nbsp;</div>Controller of Examination</div>
            <div className="ht-sig-line"><div>&nbsp;</div>Principal</div>
          </div>
        </div>
      </div></>);
  }
    const user = authService.getCurrentUser();
    if (!user) return (<><div className="card" style={{padding: "2rem", textAlign: "center"}}>Please log in to view your hall ticket.</div></>);

    if (user.role !== 'STUDENT') {
      return (<><div className="page-header">
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>Hall Ticket Management</h1>
          <p style={{color: "var(--color-text-muted)"}}>Admin features for publishing and unlocking hall tickets are located in Exam Form Management.</p>
        </div></>);
    }

    if (state.loading) {
      return (<><div className="page-header no-print" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Hall Ticket</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>Download and print your examination hall ticket.</p>
        </div>
        <div className="card" style={{padding: "4rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "40px", height: "40px", border: "4px solid var(--glass-border)", borderTopColor: "var(--color-primary)", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1.5rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Loading Hall Ticket...</p>
        </div></>);
    }

    if (state.hasError) {
      return (<><div className="page-header no-print" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>Hall Ticket</h1>
        </div>
        <div className="card" style={{padding: "4rem", textAlign: "center"}}>
          <Icon name="alert-triangle" style={{width: "48px", height: "48px", color: "var(--color-danger)", marginBottom: "1rem"}} />
          <h2 style={{color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>Unable to load hall ticket.</h2>
          <p style={{color: "var(--color-text-muted)", marginBottom: "1.5rem"}}>There was a problem connecting to the server.</p>
          <button className="btn btn-primary" data-action="HallTicketView.fetchData" onClick={() => { fetchData() }}>
            <Icon name="refresh-cw" style={{width: "16px", height: "16px", marginRight: "8px"}} /> Try Again
          </button>
        </div></>);
    }

    if (!state.ticket || !state.ticket._isPublished) {
      return (<><div className="page-header no-print" style={{marginBottom: "2rem"}}>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Hall Ticket</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>Download and print your examination hall ticket.</p>
        </div>
        <div className="card" style={{textAlign: "center", padding: "4rem 2rem"}}>
          <div style={{fontSize: "3rem", marginBottom: "1rem"}}>📄</div>
          <h2 style={{fontSize: "1.35rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem"}}>No published hall ticket is available for this examination.</h2>
          <p style={{color: "var(--color-text-muted)", maxWidth: "440px", margin: "0 auto"}}>Hall tickets become visible once released and published by the examination office.</p>
        </div></>);
    }

    return renderHallTicket(user);
}

const printStyles=`
        .ht-wrap {
          max-width: 720px;
          margin: 0 auto 2rem auto;
          background: #fff;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.10);
          font-family: 'Times New Roman', Times, serif;
          color: #111;
          line-height: 1.4;
        }
        .ht-inner { padding: 20px 24px; }
        .ht-header { display: flex; align-items: center; border-bottom: 3px double #1a237e; padding-bottom: 12px; margin-bottom: 12px; }
        .ht-logo { width: 62px; height: 62px; object-fit: contain; flex-shrink: 0; }
        .ht-title-block { flex: 1; text-align: center; padding: 0 10px; }
        .ht-college-name { font-size: 15px; font-weight: 900; letter-spacing: 1.5px; text-transform: uppercase; color: #1a237e; margin: 0 0 2px 0; font-family: Arial, sans-serif; }
        .ht-doc-title { font-size: 13px; font-weight: bold; text-decoration: underline; letter-spacing: 1px; margin: 0 0 3px 0; }
        .ht-exam-title { font-size: 11.5px; font-weight: bold; margin: 0; }
        .ht-student-section { display: flex; gap: 12px; border: 1.5px solid #1a237e; border-radius: 4px; padding: 10px; margin-bottom: 10px; background: #fafbff; }
        .ht-info-table { flex: 1; border-collapse: collapse; font-size: 11.5px; }
        .ht-info-table td { padding: 3px 6px 3px 0; vertical-align: top; }
        .ht-info-table td:first-child { font-weight: bold; width: 135px; white-space: nowrap; }
        .ht-photo-col { display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0; }
        .ht-photo-box { width: 88px; height: 108px; border: 2px solid #1a237e; overflow: hidden; background: #f0f0f0; display: flex; align-items: center; justify-content: center; }
        .ht-sig-box { width: 88px; border-top: 1.5px solid #333; padding-top: 4px; text-align: center; font-size: 10px; font-weight: bold; color: #333; }
        .ht-section-label { font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #1a237e; border-bottom: 1.5px solid #1a237e; padding-bottom: 3px; margin: 10px 0 6px 0; }
        .ht-schedule-row { display: flex; gap: 8px; margin-bottom: 0; }
        .ht-schedule-panel { flex: 1; min-width: 0; }
        .ht-panel-header { display: flex; align-items: center; gap: 5px; padding: 4px 7px; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.8px; border-radius: 3px 3px 0 0; }
        .ht-panel-theory { background: #1a237e; color: #fff; border: 1px solid #1a237e; }
        .ht-panel-practical { background: #1b5e20; color: #fff; border: 1px solid #1b5e20; }
        .ht-schedule-table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
        .ht-schedule-table th { color: #fff; border: 1px solid #555; padding: 4px 6px; text-align: left; font-weight: 700; font-size: 10px; }
        .ht-theory-th { background: #283593 !important; border-color: #1a237e !important; }
        .ht-practical-th { background: #2e7d32 !important; border-color: #1b5e20 !important; }
        .ht-schedule-table th:nth-child(1), .ht-schedule-table th:nth-child(4), .ht-schedule-table th:nth-child(5) { text-align: center; }
        .ht-instructions { border: 1px solid #aaa; border-radius: 3px; padding: 7px 10px; margin-top: 8px; font-size: 10.5px; background: #fffef5; }
        .ht-instructions h4 { font-size: 10.5px; font-weight: 900; text-transform: uppercase; text-decoration: underline; margin: 0 0 4px 0; }
        .ht-instructions ol { margin: 0; padding-left: 18px; line-height: 1.55; }
        .ht-footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 10px; padding-top: 8px; border-top: 1px dashed #bbb; }
        .ht-sig-line { text-align: center; font-size: 10.5px; font-weight: bold; }
        .ht-sig-line div { width: 140px; border-top: 1.5px solid #333; padding-top: 4px; margin: 0 auto; }
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          html, body { width: 100%; margin: 0 !important; padding: 0 !important; background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body > *, .sidebar, .stu-sidebar, .stu-header, .navbar, .sidebar-overlay, .no-print { display: none !important; }
          #app, #view-container, .main-layout, .main-wrapper, .content-area, .stu-shell, .stu-body, .stu-main-wrapper, .stu-content-area {
            all: unset !important; display: block !important; padding: 0 !important; margin: 0 !important; width: 100% !important; background: #fff !important;
          }
          .ht-wrap { max-width: 100% !important; width: 100% !important; margin: 0 !important; box-shadow: none !important; border: none !important; border-radius: 0 !important; }
          .ht-inner { padding: 0 !important; }
          .ht-header, .ht-student-section, .ht-schedule-row, .ht-instructions, .ht-footer { break-inside: avoid; page-break-inside: avoid; }
        }
      `
