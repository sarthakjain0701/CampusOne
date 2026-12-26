import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { field } from './Catalog'
import { openReactModal } from '../ui/Overlays'

export function ExamFormManagementView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
  selectedExamId: 'ALL',
  selectedSemester: 'ALL',
  selectedStatus: 'ALL',
  selectedDepartmentId: 'ALL',
  searchQuery: '',
  loading: true,
  examPeriods: [] as DocumentFields[],
  submissions: [] as DocumentFields[],
  hallTickets: [] as DocumentFields[],
  students: [] as DocumentFields[],
  departments: [] as DocumentFields[],
  subjects: [] as DocumentFields[],
  request:0,
  }))
  useLayoutEffect(()=>{
    let cancelled=false
    let unsubscribe:(()=>void)|undefined
    state.active=true
    queueMicrotask(()=>{
      if(cancelled)return
      if(authService.getCurrentUser()?.role!=='ADMIN')return
      const forms=ExamFormService.subscribeSubmissions(()=>{if(!cancelled)void fetchData()},'exam-form-management')
      const tickets=hallTicketService.subscribeAllHallTickets(rows=>{
        if(cancelled)return
        state.hallTickets=rows
        refresh()
      },'exam-form-management')
      unsubscribe=()=>{forms();tickets()}
      void fetchData()
    })
    return ()=>{cancelled=true;state.active=false;unsubscribe?.();}
  },[state])
  const display=(value:unknown)=>String(value ?? '')
  function _formatTimestampIST(iso:string) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso)) + ' IST';
    } catch (_) {
      return iso;
    }
  }

  async function fetchData() {
    const request=++state.request
    try {
      const [periods, submissions, tickets, students, departments, subjects] = await Promise.all([
        ExamFormService.getExamPeriods(),
        ExamFormService.searchExamForms({
          examId: state.selectedExamId,
          semester: state.selectedSemester,
          status: state.selectedStatus,
          departmentId: state.selectedDepartmentId,
          query: state.searchQuery
        }),
        typeof hallTicketService !== 'undefined' && hallTicketService.getAllHallTickets ? hallTicketService.getAllHallTickets() : [],
        typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore ? studentService.getStudentsFromFirestore() : [],
        typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore ? departmentService.getDepartmentsFromFirestore() : (DataStore.get('DEPARTMENTS') || []),
        typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore ? subjectService.getSubjectsFromFirestore() : []
      ]);

      if(request!==state.request)return
      state.examPeriods = periods;
      state.submissions = submissions;
      state.hallTickets = tickets;
      state.students = students;
      state.departments = departments;
      state.subjects = subjects;
    } catch (err) {
      console.error('[ExamFormManagementView] fetchData error:', err);
    } finally {
      if(request!==state.request)return
      state.loading = false;
      if(state.active)refresh();
    }
  }

  function _findStudentForForm(form:DocumentFields) {
    return state.students.find(st =>
      st.id === form.studentId ||
      st.email === form.studentEmail ||
      st.id === form.studentEmail ||
      st.uid === form.studentId
    ) || null;
  }

  function _findTicketForForm(form:DocumentFields, student:DocumentFields|null) {
    const stuKey = String(form.studentEmail || (student && student.email) || form.studentId || '').toLowerCase().trim();
    const expectedId = typeof hallTicketService !== 'undefined' && hallTicketService.buildTicketId
      ? hallTicketService.buildTicketId(form.examId, stuKey)
      : '';
    return state.hallTickets.find(t =>
      t.id === expectedId ||
      t.examFormId === form.id ||
      (t.examId === form.examId && (String(t.studentEmail || '').toLowerCase() === stuKey || t.studentId === form.studentId))
    ) || null;
  }

  function formatDateDisplay(dateStr:string) {
    if (!dateStr) return '—';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = parts[0];
    const month = months[parseInt(parts[1], 10) - 1] || parts[1];
    const day = parts[2];
    return `${day} ${month} ${year}`;
  }

  function handleSearch(val:string) {
    state.searchQuery = val;
    state.loading = true;
    void fetchData();
    if(state.active)refresh();
  }

  function filterExam(examId:string) {
    state.selectedExamId = examId;
    state.loading = true;
    void fetchData();
    if(state.active)refresh();
  }

  function filterStatus(status:string) {
    state.selectedStatus = status;
    state.loading = true;
    void fetchData();
    if(state.active)refresh();
  }

  function filterDepartment(deptId:string) {
    state.selectedDepartmentId = deptId;
    state.loading = true;
    void fetchData();
    if(state.active)refresh();
  }

  function closePeriod(id:string) {
    UIService.showConfirm("Close Exam Period", "Are you sure you want to close this exam period? Students will not be able to fill new applications.", async () => {
      try {
        await ExamFormService.closeExamPeriod(id);
        UIService.showToast("Exam period closed successfully.", "info");
        await fetchData();
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)) || "Failed to close period.", "danger");
      }
    });
  }

  async function toggleFee(formId:string, nextFeePaid:boolean) {
    const form = state.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = _findStudentForForm(form);
    const period = state.examPeriods.find(p => p.id === form.examId);
    const ticket = _findTicketForForm(form, student);
    const ticketId = ticket ? ticket.id : hallTicketService.buildTicketId(form.examId, form.studentEmail || (student && student.email) || form.studentId);
    try {
      await hallTicketService.setFeePaymentStatus(ticketId, nextFeePaid, null, {
        examForm: form,
        student,
        examPeriod: period,
        subjects: state.subjects
      });
      UIService.showToast(`Examination fee marked ${nextFeePaid ? 'PAID' : 'UNPAID'}.`, 'success');
      await fetchData();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Unable to update fee status.', 'danger');
    }
  }

  async function toggleApproval(formId:string, nextApproved:boolean) {
    const form = state.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = _findStudentForForm(form);
    const period = state.examPeriods.find(p => p.id === form.examId);
    const ticket = _findTicketForForm(form, student);
    const ticketId = ticket ? ticket.id : hallTicketService.buildTicketId(form.examId, form.studentEmail || (student && student.email) || form.studentId);
    try {
      await hallTicketService.setAdminApproval(ticketId, nextApproved, nextApproved ? 'Approved via Exam Form Management' : 'Revoked by Admin', null, {
        examForm: form,
        student,
        examPeriod: period,
        subjects: state.subjects
      });
      UIService.showToast(`Hall Ticket ${nextApproved ? 'approved & unlocked' : 'approval revoked'}.`, nextApproved ? 'success' : 'warning');
      await fetchData();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Unable to update Hall Ticket approval.', 'danger');
    }
  }

  async function publishTicketForForm(formId:string) {
    const form = state.submissions.find(s => s.id === formId) || await ExamFormService.getExamFormById(formId);
    if (!form) return;
    const student = _findStudentForForm(form);
    const period = state.examPeriods.find(p => p.id === form.examId);
    try {
      const pair = await hallTicketService.ensureHallTicketPair(form, student, period, state.subjects, null, { publish: true });
      await hallTicketService.publishHallTicket(pair.id);
      UIService.showToast('Hall Ticket published for student.', 'success');
      await fetchData();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Failed to publish Hall Ticket.', 'danger');
    }
  }

  function openCreatePeriodModal() {
    const modalHtml = (<><form id="create-exam-period-form">
        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Exam Name <span style={{color: "red"}}>*</span></label>
          <input type="text" id="p-name" className="form-control" placeholder="e.g. End Semester Examination (May 2026)" required />
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label">Semester <span style={{color: "red"}}>*</span></label>
            <select id="p-sem" defaultValue="2" className="form-control" required>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (<option key={n} value={n}>Semester {n}</option>))}
            </select>
          </div>
          <div>
            <label className="form-label">Academic Year</label>
            <input type="text" id="p-year" className="form-control" defaultValue="2025–26" required />
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div>
            <label className="form-label">Start Date <span style={{color: "red"}}>*</span></label>
            <input type="date" id="p-start" className="form-control" required />
          </div>
          <div>
            <label className="form-label">End Date <span style={{color: "red"}}>*</span></label>
            <input type="date" id="p-end" className="form-control" required />
          </div>
        </div>
      </form></>);

    openReactModal(
      "CREATE EXAM REGISTRATION PERIOD",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Create Period',
          className: 'btn-primary',
          onClick: async () => {
            const name = field('p-name');
            const semester = field('p-sem');
            const academicYear = field('p-year');
            const startDate = field('p-start');
            const endDate = field('p-end');

            try {
              await ExamFormService.createExamPeriod({ name, semester, academicYear, startDate, endDate });
              UIService.showToast("Exam period created successfully!", "success");
              UIService.closeModal();
              await fetchData();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }

  async function openReviewModal(id:string) {
    const sub = state.submissions.find(s => s.id === id) || await ExamFormService.getExamFormById(id);
    if (!sub) return;

    const student = _findStudentForForm(sub);
    const ticket = _findTicketForForm(sub, student);
    const selectedSubjects = (state.subjects || []).filter(s => (sub.selectedSubjectIds || []).includes(s.id));

    const feePaid = Boolean(ticket && ticket.feePaid === true);
    const adminApproved = Boolean(ticket && ticket.adminApproved === true);
    const published = Boolean(ticket && hallTicketService.isPublished(ticket));
    const eligible = Boolean(ticket && hallTicketService.isEligible(ticket));
    const auditLog:DocumentFields[] = (ticket && Array.isArray(ticket.eligibilityAuditLog)) ? ticket.eligibilityAuditLog : [];

    const contentHtml = (<><div style={{lineHeight: "1.55", fontSize: "0.88rem"}}>
        <h4 style={{marginBottom: "0.5rem", color: "var(--color-navy-dark)"}}>Student Information</h4>
        <div style={{background: "#F8FAFC", padding: "0.75rem", borderRadius: "6px", marginBottom: "1rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem"}}>
          <div>Name: <strong>{display(student ? student.name : (sub.studentEmail || '—'))}</strong></div>
          <div>Roll No: <strong>{display(student ? (student.rollNumber || student.rollNo) : '—')}</strong></div>
          <div>Reg No: <strong>{display(student ? student.registrationNumber : '—')}</strong></div>
          <div>Department: <strong>{display(student ? student.department : '—')}</strong></div>
          <div>Semester: <strong>Semester {display(sub.semester)}</strong></div>
          <div>Form Status: <strong>{display(sub.status)}</strong></div>
        </div>

        <h4 style={{marginBottom: "0.5rem", color: "var(--color-navy-dark)"}}>Hall Ticket Eligibility Controls (Fee Paid OR Admin Approved)</h4>
        <div style={{background: "#EFF6FF", border: "1px solid #BFDBFE", padding: "0.85rem", borderRadius: "8px", marginBottom: "1rem"}}>
          <div style={{display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", justifyContent: "space-between", marginBottom: "0.65rem"}}>
            <div>
              <strong>Status:</strong> {!published ? 'UNPUBLISHED' : (eligible ? 'UNLOCKED' : 'LOCKED')} |
              <strong>Fees:</strong> {feePaid ? 'PAID' : 'UNPAID'} |
              <strong>Admin Approval:</strong> {adminApproved ? 'APPROVED' : 'NOT APPROVED'}
            </div>
            {ticket && ticket.approvedBy ? (<><div style={{fontSize: "0.78rem", color: "#475569"}}>Approved by {display(ticket.approvedBy)} at {display(_formatTimestampIST(ticket.approvedAt))}</div></>) : ''}
          </div>
          <div style={{display: "flex", flexWrap: "wrap", gap: "0.5rem"}}>
            <button type="button" className="btn-secondary btn-sm" data-action="UIService.closeModal" onClick={() => { UIService.closeModal(); toggleFee(display(sub.id), !feePaid) }}>
              {feePaid ? 'Mark Fees Unpaid' : 'Mark Fees Paid'}
            </button>
            <button type="button" className="btn-primary btn-sm" data-action="UIService.closeModal" onClick={() => { UIService.closeModal(); toggleApproval(display(sub.id), !adminApproved) }}>
              {adminApproved ? 'Revoke Hall Ticket Approval' : 'Approve Hall Ticket'}
            </button>
            {!published ? (<><button type="button" className="btn-secondary btn-sm" data-action="UIService.closeModal" onClick={() => { UIService.closeModal(); publishTicketForForm(display(sub.id)) }}>
                Publish Hall Ticket
              </button></>) : ''}
          </div>
        </div>

        <h4 style={{marginBottom: "0.5rem", color: "var(--color-navy-dark)"}}>Selected Subjects ({selectedSubjects.length})</h4>
        <div style={{maxHeight: "110px", overflowY: "auto", border: "1px solid #E2E8F0", padding: "0.5rem", borderRadius: "6px", background: "#FFF", marginBottom: "0.85rem"}}>
          <ul style={{paddingLeft: "1.25rem", margin: "0"}}>
            {selectedSubjects.length ? selectedSubjects.map(s => (<li key={s.id}>{display(s.name)} ({display(s.code)})</li>)) : (<><li>No subjects attached</li></>)}
          </ul>
        </div>

        {auditLog.length > 0 ? (<><h4 style={{marginBottom: "0.4rem", color: "var(--color-navy-dark)"}}>Eligibility Audit Trail ({auditLog.length})</h4>
          <div style={{maxHeight: "100px", overflowY: "auto", border: "1px solid #E2E8F0", padding: "0.5rem", borderRadius: "6px", background: "#F8FAFC", fontSize: "0.76rem", marginBottom: "0.85rem"}}>
            {auditLog.map((item,index) => (<div key={index}><strong>{display(item.action)}</strong> — {display(item.actorEmail || '')} ({display(_formatTimestampIST(item.timestamp))})</div>))}
          </div></>) : ''}

        <div className="form-group">
          <label className="form-label">Review Remarks / Rejection Reason</label>
          <input type="text" id="review-comment" className="form-control" placeholder="Add comment (required for rejection)" defaultValue={display(sub.adminComment || '')} />
        </div>
      </div></>);

    openReactModal(
      `Review Exam Form — ${sub.applicationNumber}`,
      contentHtml,
      [
        { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Reject Application',
          className: 'btn-secondary',
          onClick: async () => {
            const comment = field('review-comment');
            try {
              await ExamFormService.rejectExamForm(id, comment);
              UIService.showToast("Application rejected.", "warning");
              UIService.closeModal();
              await fetchData();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        },
        {
          text: 'Approve Exam Form',
          className: 'btn-primary',
          onClick: () => {
            UIService.closeModal();
            UIService.showConfirm("Confirm Approval", "Approve this examination form and prepare Hall Ticket metadata (remains locked until Fee Paid or Hall Ticket Approved)?", async () => {
              try {
                await ExamFormService.approveExamForm(id);
                UIService.showToast("Application approved successfully!", "success");
                await fetchData();
              } catch (err) {
                UIService.showToast((err instanceof Error ? err.message : String(err)) || "Approval failed.", "danger");
              }
            });
          }
        }
      ]
    );
  }
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'ADMIN') {
      return (<><div className="card" style={{padding: "2rem", textAlign: "center", color: "var(--color-danger)"}}>Access Denied. Admins only.</div></>);
    }

    if (state.loading) {
      return (<><div className="page-header"><h1>EXAM FORM MANAGEMENT</h1></div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading exam forms...</p>
        </div></>);
    }

    const examPeriods = state.examPeriods;
    const departments = state.departments;
    const submissions = state.submissions;

    return (<><div className="exam-form-management">
        <div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px"}}>
          <div style={{flex: "1", minWidth: "0"}}>
            <h1 style={{overflowWrap: "anywhere", wordBreak: "break-word"}}>EXAM FORM MANAGEMENT</h1>
            <p>Manage exam periods, review applications, and control Hall Ticket fee/approval eligibility.</p>
          </div>
          <button className="btn-primary" style={{flexShrink: "0", whiteSpace: "nowrap", height: "40px", padding: "0 16px", fontSize: "14px"}} data-action="ExamFormManagementView.openCreatePeriodModal" onClick={() => { openCreatePeriodModal() }}>
            <Icon name="plus-circle" style={{width: "16px", height: "16px"}} /> Add Exam Period
          </button>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Icon name="calendar" /> Exam Registration Periods</h3>
          </div>
          <div className="exam-period-grid">
            {examPeriods.map(p => {
              const isExpired = p.status !== 'CLOSED' && typeof ExamFormService !== 'undefined' && ExamFormService.isExamPeriodExpired && ExamFormService.isExamPeriodExpired(p);
              const badgeCls = isExpired ? 'danger' : (p.status === 'OPEN' ? 'present' : p.status === 'UPCOMING' ? 'warning' : 'danger');
              const badgeLabel = isExpired ? 'Form Expired' : p.status;
              return (<div key={p.id} className="card exam-period-card">
                <div style={{minWidth: "0", width: "100%"}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "8px"}}>
                    <span className={`status-badge ${badgeCls}`}>{display(badgeLabel)}</span>
                    <span style={{fontSize: "0.75rem", color: "var(--color-text-muted)", whiteSpace: "nowrap"}}>Sem {display(p.semester)}</span>
                  </div>
                  <h4 style={{fontWeight: "700", margin: "0 0 0.5rem 0", color: "var(--color-navy-dark)", overflowWrap: "anywhere", wordBreak: "break-word"}}>{display(p.name)}</h4>
                  <p style={{fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "1rem"}}>
                    Start: {formatDateDisplay(p.startDate)}<br />
                    End: {formatDateDisplay(p.endDate)} (11:59 PM IST)
                  </p>
                </div>
                <div style={{display: "flex", gap: "0.5rem", borderTop: "1px solid #E2E8F0", paddingTop: "0.75rem", width: "100%"}}>
                  {p.status !== 'CLOSED' && !isExpired ? (<><button className="btn-secondary" style={{width: "100%", justifyContent: "center"}} data-action="ExamFormManagementView.closePeriod" onClick={() => { closePeriod(display(p.id)) }}>
                      Close Period
                    </button></>) : (<><span style={{fontSize: "0.75rem", color: "var(--color-text-light)", textAlign: "center", width: "100%"}}>{isExpired ? 'Expired Automatically (IST)' : 'Registration Closed'}</span></>)}
                </div>
              </div>);
            })}
          </div>
        </div>

        <div className="card">
          <div className="exam-filters">
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Search Student / Roll No / App No</label>
              <input type="text" className="form-control" placeholder="Search..." defaultValue={display(state.searchQuery)} data-action="ExamFormManagementView.handleSearch" onKeyUp={event => { handleSearch(event.currentTarget.value) }} />
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Filter Exam</label>
              <select value={state.selectedExamId} className="form-control" data-action="ExamFormManagementView.filterExam" onChange={event => { filterExam(event.currentTarget.value) }}>
                <option value="ALL">All Exams</option>
                {examPeriods.map(p => (<option key={p.id} value={display(p.id)}>{display(p.name)}</option>))}
              </select>
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Filter Status</label>
              <select value={state.selectedStatus} className="form-control" data-action="ExamFormManagementView.filterStatus" onChange={event => { filterStatus(event.currentTarget.value) }}>
                <option value="ALL">All Statuses</option>
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="MANUAL_REVIEW_REQUIRED">MANUAL_REVIEW_REQUIRED</option>
              </select>
            </div>
            <div>
              <label className="form-label" style={{fontSize: "0.8rem"}}>Filter Department</label>
              <select value={state.selectedDepartmentId} className="form-control" data-action="ExamFormManagementView.filterDepartment" onChange={event => { filterDepartment(event.currentTarget.value) }}>
                <option value="ALL">All Departments</option>
                {departments.map(d => (<option key={d.id} value={display(d.name || d.id)}>{display(d.name)}</option>))}
              </select>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Icon name="clipboard-list" /> Submissions &amp; Hall Ticket Eligibility ({submissions.length})</h3>
          </div>

          {submissions.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
              No examination form submissions found matching criteria.
            </div></>) : (<><div className="exam-submissions-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Application No</th>
                    <th>Student</th>
                    <th>Exam &amp; Sem</th>
                    <th>Form Status</th>
                    <th>Fee Status</th>
                    <th>Admin Approval</th>
                    <th>Hall Ticket Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map(s => {
                    const student = _findStudentForForm(s);
                    const period = examPeriods.find(p => p.id === s.examId);
                    const ticket = _findTicketForForm(s, student);

                    let badgeClass = 'warning';
                    if (s.status === 'APPROVED') badgeClass = 'present';
                    if (s.status === 'REJECTED') badgeClass = 'danger';
                    if (s.status === 'SUBMITTED') badgeClass = 'active';

                    const feePaid = Boolean(ticket && ticket.feePaid === true);
                    const adminApproved = Boolean(ticket && ticket.adminApproved === true);
                    const published = Boolean(ticket && hallTicketService.isPublished(ticket));
                    const eligible = Boolean(ticket && hallTicketService.isEligible(ticket));

                    const htBadge = !ticket
                      ? (<><span className="status-badge">NOT GENERATED</span></>)
                      : (!published
                        ? (<><span className="status-badge warning">UNPUBLISHED</span></>)
                        : (eligible
                          ? (<><span className="status-badge present">UNLOCKED</span></>)
                          : (<><span className="status-badge absent">LOCKED</span></>)));

                    return (<tr key={s.id}>
                        <td><strong>{display(s.applicationNumber)}</strong></td>
                        <td>
                          <div><strong>{display(student ? student.name : (s.studentEmail || s.studentId))}</strong></div>
                          <div style={{fontSize: "0.74rem", color: "#64748B"}}>{display(student ? (student.rollNumber || student.rollNo || student.registrationNumber) : '')}</div>
                        </td>
                        <td>
                          <div>{display(period ? period.name : s.examId)}</div>
                          <div style={{fontSize: "0.74rem", color: "#64748B"}}>Sem {display(s.semester)}</div>
                        </td>
                        <td><span className={`status-badge ${badgeClass}`}>{display(s.status)}</span></td>
                        <td>
                          <span className={`status-badge ${feePaid ? 'present' : 'absent'}`}>{feePaid ? 'PAID' : 'UNPAID'}</span>
                        </td>
                        <td>
                          <span className={`status-badge ${adminApproved ? 'present' : 'warning'}`}>{adminApproved ? 'APPROVED' : 'NOT APPROVED'}</span>
                          {adminApproved && ticket && ticket.approvedBy ? (<><div style={{fontSize: "0.7rem", color: "#64748B", marginTop: "2px"}}>By {display(ticket.approvedBy)}<br />{display(_formatTimestampIST(ticket.approvedAt))}</div></>) : ''}
                        </td>
                        <td>{htBadge}</td>
                        <td className="action-btn-container">
                          <div style={{display: "flex", flexWrap: "wrap", gap: "4px"}}>
                            <button className="btn-primary btn-sm" data-action="ExamFormManagementView.openReviewModal" onClick={() => { openReviewModal(display(s.id)) }}>
                              <Icon name="check-square" style={{width: "12px", height: "12px"}} /> Manage
                            </button>
                            <button className="btn-secondary btn-sm" data-action="ExamFormManagementView.toggleFee" onClick={() => { toggleFee(display(s.id), !feePaid) }}>
                              {feePaid ? 'Mark Unpaid' : 'Mark Paid'}
                            </button>
                            <button className="btn-secondary btn-sm" data-action="ExamFormManagementView.toggleApproval" onClick={() => { toggleApproval(display(s.id), !adminApproved) }}>
                              {adminApproved ? 'Revoke' : 'Approve HT'}
                            </button>
                          </div>
                        </td>
                      </tr>);
                  })}
                </tbody>
              </table>
            </div></>)}
        </div>
      </div></>);
}
