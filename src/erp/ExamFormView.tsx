import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { router } from '../routing/router'

export function ExamFormView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
    viewMode:'dashboard',selectedExamPeriodId:null as string|null,
    selectedSubjectIds:[] as string[],reviewFormData:null as DocumentFields|null,
    viewingSubmissionId:null as string|null,declarationAgreed:false,initialized:false,loading:true,
    error:null as string|null,_isFetching:false,_loadedForUid:null as string|null,
    student:null as DocumentFields|null,examPeriods:[] as DocumentFields[],submissions:[] as DocumentFields[],
    subjects:[] as DocumentFields[],_expiryTimerId:null as ReturnType<typeof setTimeout>|null
  }))
  useLayoutEffect(()=>{
    let cancelled=false

    state.active=true
    queueMicrotask(()=>{
      if(cancelled)return
      void fetchData()
    })
    return ()=>{cancelled=true;state.active=false;_clearExpiryTimer()}
  },[state])
  function _clearExpiryTimer() {
    if (state._expiryTimerId) {
      clearTimeout(state._expiryTimerId);
      state._expiryTimerId = null;
    }
  }

  function _scheduleExpiryRefresh() {
    _clearExpiryTimer();
    if (typeof ExamFormService === 'undefined' || !ExamFormService.getNextExpiryDelayMs) return;
    if(!state.active)return
    const delayMs = ExamFormService.getNextExpiryDelayMs(state.examPeriods);
    if (delayMs === null) return;

    state._expiryTimerId = setTimeout(() => {
      state._expiryTimerId = null;
      if (!state.active || router.currentView !== 'exam-form') return;
      if (state.viewMode === 'fill' || state.viewMode === 'review') {
        const activePeriod = (state.examPeriods || []).find(p => p.id === state.selectedExamPeriodId);
        if (!activePeriod || (ExamFormService.isExamPeriodExpired && ExamFormService.isExamPeriodExpired(activePeriod))) {
          if (window.UIService && UIService.closeModal) UIService.closeModal();
          state.viewMode = 'dashboard';
          if (window.UIService && UIService.showToast) {
            UIService.showToast('Form Expired: The application deadline has passed.', 'danger');
          }
        }
      }
      if(state.active)refresh();
      _scheduleExpiryRefresh();
    }, delayMs);
  }

  function retry() {
    state.loading = true;
    state.initialized = false;
    state.error = null;
    state._loadedForUid = null;
    fetchData();
  }

  async function fetchData() {
    if (state._isFetching) return;
    state._isFetching = true;
    state.loading = true;
    state.error = null;

    if (state.initialized) if(state.active)refresh();

    try {
      const user = authService.getCurrentUser();
      if (!user) {
        state.loading = false;
        state.initialized = true;
        state._isFetching = false;
        if(state.active)refresh();
        return;
      }
      const uidKey = String(user.uid || user.id || user.email || '');

      const fetchPromise = (async () => {
         let resolvedStudent = null;
         if (typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
           resolvedStudent = await studentService.resolveStudentProfile(user).catch(() => null);
         }

         state.student = resolvedStudent || {
           id: user.uid || user.id,
           name: user.name || user.displayName || 'Student',
           email: user.email,
           department: user.department || '',
           semester: user.semester || '',
           section: user.section || '',
           rollNumber: (user as SessionUser & {rollNumber?:string}).rollNumber || (user as SessionUser & {rollNo?:string}).rollNo || '—',
           registrationNumber: user.registrationNumber || '—'
         };

         if (typeof ExamFormService !== 'undefined') {
            state.examPeriods = await ExamFormService.getExamPeriods();
            state.submissions = await ExamFormService.getStudentExamForms(state.student.id, state.student.email || user.email);
         } else {
            state.examPeriods = [];
            state.submissions = [];
         }

         if (typeof subjectService !== 'undefined') {
            let allSubjs:DocumentFields[] = [];
            if (subjectService.getSubjectsFromFirestore) {
              allSubjs = await subjectService.getSubjectsFromFirestore().catch(() => []);
            }
            if (!allSubjs || allSubjs.length === 0) {
              allSubjs = subjectService.getSubjects ? subjectService.getSubjects() : [];
            }
            state.subjects = (allSubjs || []).filter(s =>
              (!state.student?.department || s.department === state.student?.department) &&
              (!state.student?.semester || Number(s.semester) === Number(state.student?.semester))
            );
         } else {
            state.subjects = [];
         }
      })();

      // Timeout Protection: 10s (cleared immediately on settle to avoid dangling timers)
      let reqTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise((_, reject) => {
        reqTimeoutId = setTimeout(() => reject(new Error('Request timed out')), 10000);
      });
      await Promise.race([fetchPromise, timeoutPromise]).finally(() => {
        if (reqTimeoutId !== undefined) clearTimeout(reqTimeoutId);
      });

      state._loadedForUid = uidKey;
      state.loading = false;
      state.initialized = true;
      state._isFetching = false;
      _scheduleExpiryRefresh();
      if(state.active)refresh();
    } catch (e) {
      console.error("ExamFormView fetchData Error:", e);
      state.error = "Unable to load examination form. Please try again.";
      state.loading = false;
      state.initialized = true;
      state._isFetching = false;
      if(state.active)refresh();
    }
  }

  function renderDashboard(student:DocumentFields) {
    const examPeriods = state.examPeriods || [];
    const activePeriods = examPeriods.filter(p =>
      p &&
      (p.status === 'OPEN' || p.status === 'UPCOMING') &&
      (!p.semester || !student.semester || Number(p.semester) === Number(student.semester))
    );
    const submissions = state.submissions || [];

    return (<><div className="page-header">
        <h1>EXAMINATION FORMS</h1>
        <p>Apply for end-semester examinations and view submission history.</p>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header">
          <h3 className="card-title"><Icon name="file-signature" /> Active Exam Registrations</h3>
        </div>

        {activePeriods.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            <Icon name="file-x-2" style={{width: "36px", height: "36px", color: "#64748B", marginBottom: "0.65rem"}} aria-hidden="true" />
            <div style={{fontSize: "1.05rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.3rem"}}>
              Examination form is currently not available.
            </div>
            <div style={{fontSize: "0.86rem"}}>
              Please check back after the Admin publishes the examination form for your semester.
            </div>
          </div></>) : (<><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.25rem", padding: "1rem 0"}}>
            {activePeriods.map(p => {
              const eligible = (!state.submissions.find(s => s.examId === p.id && s.status !== 'REJECTED' && s.status !== 'NOT_SUBMITTED'));
              const submittedForm = submissions.find(s => s.examId === p.id && s.status !== 'NOT_SUBMITTED');
              const isExpired = typeof ExamFormService !== 'undefined' && ExamFormService.isExamPeriodExpired
                ? ExamFormService.isExamPeriodExpired(p)
                : false;

              let actionBtnHtml:React.ReactNode = null;
              let statusLabelHtml:React.ReactNode = null;

              if (submittedForm) {
                let badgeClass = 'warning';
                if (submittedForm.status === 'APPROVED') badgeClass = 'present';
                if (submittedForm.status === 'REJECTED') badgeClass = 'danger';
                if (submittedForm.status === 'SUBMITTED') badgeClass = 'active';

                statusLabelHtml = (<><span className={`status-badge ${badgeClass}`} style={{fontSize: "0.75rem"}}>{submittedForm.status}</span></>);
                actionBtnHtml = (<><button className="btn-secondary" style={{width: "100%", justifyContent: "center"}} data-action="ExamFormView.viewSubmittedForm" onClick={() => { viewSubmittedForm(submittedForm.id) }}>
                    <Icon name="eye" /> View Submitted Form
                  </button></>);
              } else if (isExpired) {
                statusLabelHtml = (<><span className="status-badge danger" style={{fontSize: "0.75rem"}}>Form Expired</span></>);
                actionBtnHtml = (<><button type="button" className="btn-secondary" style={{width: "100%", justifyContent: "center", cursor: "not-allowed", color: "var(--color-danger)", borderColor: "#FECACA", background: "#FEF2F2", fontWeight: "700"}} disabled aria-disabled="true">
                    <Icon name="clock" style={{width: "16px", height: "16px"}} aria-hidden="true" /> Form Expired
                  </button></>);
              } else if (p.status === 'OPEN' && eligible) {
                statusLabelHtml = (<><span className="status-badge present" style={{fontSize: "0.75rem"}}>OPEN</span></>);
                actionBtnHtml = (<><button className="btn-primary" style={{width: "100%", justifyContent: "center"}} data-action="ExamFormView.startApplication" onClick={() => { startApplication(p.id) }}>
                    <Icon name="edit" /> Apply Now
                  </button></>);
              } else if (p.status === 'UPCOMING') {
                statusLabelHtml = (<><span className="status-badge warning" style={{fontSize: "0.75rem"}}>UPCOMING</span></>);
                actionBtnHtml = (<><button className="btn-secondary" style={{width: "100%", justifyContent: "center"}} disabled>
                    Not Started Yet
                  </button></>);
              } else {
                statusLabelHtml = (<><span className="status-badge danger" style={{fontSize: "0.75rem"}}>CLOSED</span></>);
                actionBtnHtml = (<><button className="btn-secondary" style={{width: "100%", justifyContent: "center"}} disabled>
                    Application Closed / Complete
                  </button></>);
              }

              return (<div key={p.id} className="card" style={{border: "1px solid var(--color-border)", background: "#FAF9F6", marginBottom: "0"}}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem"}}>
                    <h4 style={{fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>{p.name}</h4>
                    {statusLabelHtml}
                  </div>
                  <div style={{fontSize: "0.875rem", color: "var(--color-text-muted)", marginBottom: "1.25rem", lineHeight: "1.6"}}>
                    <div>Semester: <strong>Semester {p.semester}</strong></div>
                    <div>Academic Year: <strong>{p.academicYear}</strong></div>
                    <div>Submission Deadline: <strong style={{color: "var(--color-danger)"}}>{formatDateDisplay(p.endDate)} (11:59 PM IST)</strong></div>
                  </div>
                  {actionBtnHtml}
                </div>);
            })}
          </div></>)}
      </div>


      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="history" /> Application History</h3>
        </div>

        {submissions.length === 0 ? (<><div style={{padding: "2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            No previous examination applications submitted.
          </div></>) : (<><div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Application No.</th>
                  <th>Exam Name</th>
                  <th>Semester</th>
                  <th>Submission Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map(s => {
                  const p = examPeriods.find(ep => ep.id === s.examId);
                  let statusClass = 'warning';
                  if (s.status === 'APPROVED') statusClass = 'present';
                  if (s.status === 'REJECTED') statusClass = 'danger';
                  if (s.status === 'SUBMITTED') statusClass = 'active';

                  return (<tr key={s.id}>
                      <td><strong>{s.applicationNumber}</strong></td>
                      <td>{p ? p.name : 'Semester Exam'}</td>
                      <td>Semester {s.semester}</td>
                      <td>{s.submittedAt ? formatDateDisplay(s.submittedAt) : '—'}</td>
                      <td><span className={`status-badge ${statusClass}`}>{s.status}</span></td>
                      <td>
                        <button className="btn-secondary"  data-action="ExamFormView.viewSubmittedForm" onClick={() => { viewSubmittedForm(s.id) }}>
                          <Icon name="eye" style={{width: "14px", height: "14px"}} /> View
                        </button>
                      </td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div></>)}
      </div></>);
  }

  // --------------------------------------------------------------------------
  // FILL EXAM FORM VIEW
  // --------------------------------------------------------------------------
  function renderFillForm(student:DocumentFields) {
    const examPeriod = state.examPeriods.find(p => p.id === state.selectedExamPeriodId);
    if(!examPeriod)return renderDashboard(student)
    const allSubjects = state.subjects;

    // Eligible subjects for student's current semester
    const eligibleSubjects = allSubjects.filter(sub => sub.semester === Number(examPeriod.semester));

    return (<><div className="page-header">
        <button className="btn-secondary" data-action="ExamFormView.backToDashboard" onClick={() => { backToDashboard() }} style={{marginBottom: "0.5rem"}}>
          <Icon name="arrow-left" /> Cancel
        </button>
        <h1>Fill Examination Form</h1>
        <p>Exam: <strong>{examPeriod.name}</strong> | Academic Year: <strong>{examPeriod.academicYear}</strong></p>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header" style={{borderBottom: "1px solid #F1F5F9", paddingBottom: "0.75rem"}}>
          <h3 className="card-title"><Icon name="user-check" /> Student Details (Read-only)</h3>
        </div>
        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem", paddingTop: "1rem", fontSize: "0.9rem", lineHeight: "1.6"}}>
          <div>
            <div>Student Name: <strong style={{color: "var(--color-navy-dark)"}}>{student.name}</strong></div>
            <div>Roll Number: <strong style={{color: "var(--color-navy-dark)"}}>{student.rollNumber || '—'}</strong></div>
            <div>Registration Number: <strong style={{color: "var(--color-navy-dark)"}}>{student.registrationNumber || '—'}</strong></div>
          </div>
          <div>
            <div>Course: <strong style={{color: "var(--color-navy-dark)"}}>B.Tech</strong></div>
            <div>Branch: <strong style={{color: "var(--color-navy-dark)"}}>{student.department || 'Computer Science'}</strong></div>
            <div>Semester: <strong style={{color: "var(--color-navy-dark)"}}>Semester {examPeriod.semester}</strong></div>
          </div>
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header" style={{borderBottom: "1px solid #F1F5F9", paddingBottom: "0.75rem"}}>
          <h3 className="card-title"><Icon name="book-open" /> Select Examination Subjects</h3>
          <span className="card-subtitle">Choose the subjects you are applying to write.</span>
        </div>

        <div style={{paddingTop: "1rem"}}>
          {eligibleSubjects.length === 0 ? (<><div style={{color: "var(--color-danger)", fontWeight: "500", padding: "0.5rem 0"}}>No subjects are currently available for examination registration.</div></>) : (<><div className="subject-selection-list">
              {(() => {
                const theorySubjects = eligibleSubjects.filter(sub => sub.type !== 'PRACTICAL' && !sub.name.toLowerCase().includes('lab'));
                const practicalSubjects = eligibleSubjects.filter(sub => sub.type === 'PRACTICAL' || sub.name.toLowerCase().includes('lab'));
                return (<>
                {theorySubjects.length ? (<><h4 style={{marginBottom: "0.75rem", color: "var(--color-navy-dark)", fontSize: "0.95rem", fontWeight: "800"}}>THEORY</h4>
                  <div style={{display: "grid", gap: "0.75rem", marginBottom: "1.5rem"}}>{theorySubjects.map(sub => {
                    const checked = state.selectedSubjectIds.includes(sub.id) ? 'checked' : '';
                    return (<label key={sub.id} className="checkbox-container" style={{display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: "500", fontSize: "0.95rem"}}>
                        <input type="checkbox" style={{width: "18px", height: "18px", cursor: "pointer"}} value={sub.id} defaultChecked={!!checked} data-action="ExamFormView.toggleSubjectSelection" onChange={event => { toggleSubjectSelection(event.currentTarget) }} />
                        <span>{sub.code} — {sub.name} <span style={{color: "var(--color-text-muted)", fontSize: "0.8rem"}}>({sub.credits} Credits)</span></span>
                      </label>);
                  })}</div></>) : null}

                {practicalSubjects.length ? (<><h4 style={{marginBottom: "0.75rem", color: "var(--color-navy-dark)", fontSize: "0.95rem", fontWeight: "800"}}>PRACTICAL</h4>
                  <div style={{display: "grid", gap: "0.75rem"}}>{practicalSubjects.map(sub => {
                    const checked = state.selectedSubjectIds.includes(sub.id) ? 'checked' : '';
                    const subjectName = !sub.name.toLowerCase().includes('lab') ? `${sub.name} Lab` : sub.name;
                    return (<label key={sub.id} className="checkbox-container" style={{display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontWeight: "500", fontSize: "0.95rem"}}>
                        <input type="checkbox" style={{width: "18px", height: "18px", cursor: "pointer"}} value={sub.id} defaultChecked={!!checked} data-action="ExamFormView.toggleSubjectSelection" onChange={event => { toggleSubjectSelection(event.currentTarget) }} />
                        <span>{sub.code} — {subjectName} <span style={{color: "var(--color-text-muted)", fontSize: "0.8rem"}}>({sub.credits} Credits)</span></span>
                      </label>);
                  })}</div></>) : null}</>);
              })()}
            </div></>)}
        </div>
      </div>

      <div style={{display: "flex", gap: "1rem", justifyContent: "flex-end"}}>
        <button className="btn-secondary" data-action="ExamFormView.backToDashboard" onClick={() => { backToDashboard() }}>Cancel</button>
        <button className="btn-primary" data-action="ExamFormView.proceedToReview" onClick={() => { proceedToReview() }}>Proceed to Review <Icon name="arrow-right" /></button>
      </div></>);
  }

  // --------------------------------------------------------------------------
  // REVIEW FORM VIEW
  // --------------------------------------------------------------------------
  function renderReviewForm(student:DocumentFields) {
    const examPeriod = state.examPeriods.find(p => p.id === state.selectedExamPeriodId);
    if(!examPeriod)return renderDashboard(student)
    const subjects = state.subjects;
    const selectedSubjects = subjects.filter(s => state.selectedSubjectIds.includes(s.id));

    return (<><div className="page-header">
        <button className="btn-secondary" data-action="ExamFormView.backToFill" onClick={() => { backToFill() }} style={{marginBottom: "0.5rem"}}>
          <Icon name="arrow-left" /> Back to Edit
        </button>
        <h1>Review Examination Form</h1>
        <p>Review details carefully before final submission. Exam forms cannot be edited after submission.</p>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header" style={{borderBottom: "1px solid #F1F5F9", paddingBottom: "0.75rem"}}>
          <h3 className="card-title"><Icon name="file-check" /> Application Summary</h3>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", padding: "1rem 0", fontSize: "0.9rem", lineHeight: "1.6", borderBottom: "1px dashed #E2E8F0"}}>
          <div>
            <div><strong>Student Name:</strong> {student.name}</div>
            <div><strong>Roll Number:</strong> {student.rollNumber || '—'}</div>
            <div><strong>Registration Number:</strong> {student.registrationNumber || '—'}</div>
            <div><strong>Exam Name:</strong> {examPeriod.name}</div>
          </div>
          <div>
            <div><strong>Semester:</strong> Semester {examPeriod.semester}</div>
            <div><strong>Academic Year:</strong> {examPeriod.academicYear}</div>
            <div><strong>Deadline:</strong> {formatDateDisplay(examPeriod.endDate)}</div>
          </div>
        </div>

        <div style={{paddingTop: "1rem"}}>
          <h4 style={{marginBottom: "0.5rem", color: "var(--color-navy-dark)"}}>Selected Subjects:</h4>
          <ul style={{paddingLeft: "1.25rem", fontSize: "0.9rem", lineHeight: "1.6"}}>
            {selectedSubjects.map(s => (<li key={s.id}><strong>{s.name}</strong> ({s.code})</li>))}
          </ul>
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.5rem", border: "1px solid var(--color-warning-border)", background: "var(--color-warning-bg)"}}>
        <h4 style={{color: "var(--color-warning)", fontSize: "1rem", marginBottom: "0.5rem"}}><Icon name="alert-triangle" /> Student Declaration</h4>
        <p style={{fontSize: "0.875rem", color: "#92400E", marginBottom: "1rem", lineHeight: "1.5"}}>
          "I confirm that the information provided in this examination form is correct and I am eligible to sit for the registered subjects."
        </p>
        <label style={{display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontWeight: "600", fontSize: "0.9rem", color: "#92400E"}}>
          <input type="checkbox" id="declaration-check" style={{width: "18px", height: "18px"}} defaultChecked={state.declarationAgreed} data-action="ExamFormView.toggleDeclaration" onChange={event => { toggleDeclaration(event.currentTarget.checked) }} />
          <span>I Agree and Declare</span>
        </label>
      </div>

      <div style={{display: "flex", gap: "1rem", justifyContent: "flex-end"}}>
        <button className="btn-secondary" data-action="ExamFormView.backToFill" onClick={() => { backToFill() }}><Icon name="edit" /> Back</button>
        <button className="btn-primary" data-action="ExamFormView.submitFormPrompt" onClick={() => { submitFormPrompt() }}>Submit Form <Icon name="check" /></button>
      </div></>);
  }  // --------------------------------------------------------------------------
  // SUCCESS / RESULT STATE
  // --------------------------------------------------------------------------
  function renderSuccessState(_student:DocumentFields) {
    const sub = state.reviewFormData;

    const isApproved = sub && sub.status === 'APPROVED';
    const isManualReview = sub && sub.status === 'MANUAL_REVIEW_REQUIRED';

    const title = isApproved ? "EXAM FORM APPROVED" : "EXAM FORM SUBMITTED SUCCESSFULLY";
    const subtitle = isApproved
      ? "Your examination form has been verified and automatically approved."
      : (isManualReview ? "Your form is currently under administrative review. Hall Ticket will be available after approval." : "Your application has been received and is currently under review by college administration.");

    const icon = isApproved ? 'check-circle' : 'clock';
    const iconColor = isApproved ? '#16A34A' : '#EAB308';

    return (<><div className="card" style={{maxWidth: "600px", margin: "2rem auto", textAlign: "center", padding: "3rem 2rem"}}>
        <div style={{width: "64px", height: "64px", borderRadius: "50%", background: isApproved ? '#DCFCE7' : '#FEF3C7', color: iconColor, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem auto"}}>
          <Icon name={icon} style={{width: "36px", height: "36px"}} />
        </div>
        <h2 style={{color: "var(--color-navy-dark)", fontWeight: "800", marginBottom: "0.5rem"}}>{title}</h2>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.95rem", marginBottom: "1.5rem"}}>
          {subtitle}
        </p>

        <div style={{background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "8px", padding: "1.25rem", textAlign: "left", fontSize: "0.9rem", lineHeight: "1.6", marginBottom: "2rem"}}>
          <div>Application Number: <strong style={{color: "#2563EB"}}>{sub ? sub.applicationNumber : 'EXF-2026-0001'}</strong></div>
          <div>Status: <strong style={{color: isApproved ? '#16A34A' : (isManualReview ? '#EAB308' : '#2563EB')}}>{sub ? (sub.isAutoApproved ? 'Approved ✓' : sub.status) : 'SUBMITTED'}</strong></div>
          <div>Submission Date: <strong>{sub ? formatDateDisplay(sub.submittedAt) : 'Today'}</strong></div>
          {isApproved ? (<><div style={{marginTop: "0.5rem", paddingTop: "0.5rem", borderTop: "1px solid #E2E8F0"}}>Hall Ticket: <strong style={{color: "#16A34A"}}>Available ✓</strong></div></>) : ''}
        </div>

        <div style={{display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap"}}>
          <button className="btn-secondary" data-action="ExamFormView.backToDashboard" onClick={() => { backToDashboard() }}>Return to Portal</button>
          <button className="btn-primary" data-action="ExamFormView.viewSubmittedForm" onClick={() => { viewSubmittedForm(sub ? sub.id : '') }}>View Application</button>
          {isApproved ? (<><button className="btn-secondary" style={{color: "var(--color-primary)", borderColor: "var(--color-primary)"}} data-action="router.navigateTo" onClick={() => { router.navigateTo('hall-ticket') }}><Icon name="file-text" style={{width: "16px", height: "16px", display: "inline", marginRight: "4px"}} /> View Hall Ticket</button></>) : ''}
        </div>
      </div></>);
  }

  // --------------------------------------------------------------------------
  // VIEW SUBMITTED FORM DETAILS (READ-ONLY VIEW)
  // --------------------------------------------------------------------------
  function renderViewFormDetails(student:DocumentFields) {
    const submission = (state.submissions.find(s => s.id === state.viewingSubmissionId));
    if (!submission) return (<><div className="card">Application not found.</div></>);

    const examPeriod = state.examPeriods.find(p => p.id === submission.examId);
    const subjects = state.subjects;
    const selectedSubjects = subjects.filter(s => submission.selectedSubjectIds.includes(s.id));

    let badgeClass = 'warning';
    if (submission.status === 'APPROVED') badgeClass = 'present';
    if (submission.status === 'REJECTED') badgeClass = 'danger';
    if (submission.status === 'SUBMITTED') badgeClass = 'active';
    if (submission.status === 'MANUAL_REVIEW_REQUIRED') badgeClass = 'warning';

    const displayStatus = (submission.status === 'APPROVED' && submission.isAutoApproved) ? 'Auto Approved ✓' : (submission.status === 'APPROVED' ? 'Approved' : submission.status);

    return (<><div className="page-header">
        <button className="btn-secondary" data-action="ExamFormView.backToDashboard" onClick={() => { backToDashboard() }} style={{marginBottom: "0.5rem"}}>
          <Icon name="arrow-left" /> Back to Dashboard
        </button>
        <h1>Application Details — {submission.applicationNumber}</h1>
        <div style={{display: "flex", alignItems: "center", gap: "1rem"}}>
          <p style={{margin: "0"}}>Status: <span className={`status-badge ${badgeClass}`} style={{fontWeight: "700"}}>{displayStatus}</span></p>
          {submission.status === 'APPROVED' ? (<><button className="btn-primary btn-sm" data-action="router.navigateTo" onClick={() => { router.navigateTo('hall-ticket') }}>
              <Icon name="download" style={{width: "14px", height: "14px", display: "inline"}} /> Download Hall Ticket
            </button></>) : ''}
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div className="card-header" style={{borderBottom: "1px solid #F1F5F9", paddingBottom: "0.75rem"}}>
          <h3 className="card-title"><Icon name="file-text" /> Submitted Form Details</h3>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1.5rem", padding: "1.25rem 0", fontSize: "0.925rem", lineHeight: "1.7", borderBottom: "1px dashed #E2E8F0"}}>
          <div>
            <div>Student: <strong>{student.name}</strong></div>
            <div>Roll Number: <strong>{student.rollNumber || '—'}</strong></div>
            <div>Registration No: <strong>{student.registrationNumber || '—'}</strong></div>
            <div>Exam Period: <strong>{examPeriod ? examPeriod.name : 'End Sem Exam'}</strong></div>
          </div>
          <div>
            <div>Semester: <strong>Semester {submission.semester}</strong></div>
            <div>Academic Year: <strong>{submission.academicYear}</strong></div>
            <div>Submission Date: <strong>{formatDateDisplay(submission.submittedAt)}</strong></div>
          </div>
        </div>


        <div style={{paddingTop: "1.25rem"}}>
          <h4 style={{marginBottom: "0.5rem", color: "var(--color-navy-dark)"}}>Selected Examination Subjects:</h4>
          <ul style={{paddingLeft: "1.5rem", fontSize: "0.9rem", lineHeight: "1.6"}}>
            {selectedSubjects.map(s => (<li key={s.id}><strong>{s.name}</strong> ({s.code}) - {s.credits} Credits</li>))}
          </ul>
        </div>
      </div>


      {submission.adminComment ? (<><div className="card" style={{borderLeft: `4px solid ${submission.status === 'APPROVED' ? 'var(--color-success)' : 'var(--color-danger)'}`, background: "#F8FAFC"}}>
          <h4 style={{color: "var(--color-navy-dark)", fontSize: "0.95rem", marginBottom: "0.25rem"}}>Administrator Remarks:</h4>
          <p style={{fontSize: "0.9rem", color: "var(--color-text-muted)", fontStyle: "italic"}}>"{submission.adminComment}"</p>
        </div></>) : ''}</>);
  }

  // --------------------------------------------------------------------------
  // CONTROLLER LOGIC METHODS
  // --------------------------------------------------------------------------
  function _ensurePeriodStillOpen(examId:string|null = null) {
    const targetId = examId || state.selectedExamPeriodId;
    const examPeriod = (state.examPeriods || []).find(p => p.id === targetId);
    const expired = typeof ExamFormService !== 'undefined' && ExamFormService.isExamPeriodExpired
      ? !!examPeriod && ExamFormService.isExamPeriodExpired(examPeriod)
      : false;
    if (!examPeriod || examPeriod.status !== 'OPEN' || expired) {
      state.viewMode = 'dashboard';
      if (window.UIService && UIService.showToast) {
        UIService.showToast('Form Expired: Applications are closed for this examination period.', 'danger');
      }
      if(state.active)refresh();
      return null;
    }
    return examPeriod;
  }

  function startApplication(examId:string) {
    const examPeriod = _ensurePeriodStillOpen(examId);
    if (!examPeriod) return;
    state.selectedExamPeriodId = examId;
    state.selectedSubjectIds = [];
    state.declarationAgreed = false;

    // Auto-check/select eligible subjects by default to make form filling quick
    const allSubjects = state.subjects;
    const eligible = allSubjects.filter(sub => sub.semester === Number(examPeriod.semester));
    state.selectedSubjectIds = eligible.map(sub => sub.id);

    state.viewMode = 'fill';
    if(state.active)refresh();
  }

  function toggleSubjectSelection(input:HTMLInputElement) {
    const id = input.value;
    if (input.checked) {
      if (!state.selectedSubjectIds.includes(id)) state.selectedSubjectIds.push(id);
    } else {
      state.selectedSubjectIds = state.selectedSubjectIds.filter(sid => sid !== id);
    }
  }

  function proceedToReview() {
    if (!_ensurePeriodStillOpen()) return;
    if (state.selectedSubjectIds.length === 0) {
      UIService.showToast("At least one eligible subject must be selected.", "danger");
      return;
    }
    state.viewMode = 'review';
    if(state.active)refresh();
  }

  function toggleDeclaration(checked:boolean) {
    state.declarationAgreed = checked;
  }

  function submitFormPrompt() {
    if (!_ensurePeriodStillOpen()) return;
    if (!state.declarationAgreed) {
      UIService.showToast("Please agree to the student declaration before submitting.", "warning");
      return;
    }

    openReactModal(
      "CONFIRM SUBMISSION",
      (<><p style={{color: "var(--color-navy-dark)", lineHeight: "1.5"}}>Are you sure you want to submit the examination form? You will not be able to edit your selected subjects after submission.</p></>),
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Confirm Submission',
          className: 'btn-primary',
          onClick: () => {
            UIService.closeModal();
            executeSubmission();
          }
        }
      ]
    );
  }

  async function executeSubmission() {
    if (!_ensurePeriodStillOpen()) return;
    const user = authService.getCurrentUser();
    if(!user || !state.selectedExamPeriodId)return
    const student = state.student || {
      id: user ? (user.uid || user.id) : '',
      name: user ? (user.name || user.displayName) : 'Student',
      registrationNumber: '—',
      rollNumber: '—'
    };

    try {
      // 1. Create form
      const form = await ExamFormService.createExamForm({
        studentId: student.id,
        studentEmail: student.email || user.email,
        examId: state.selectedExamPeriodId,
        selectedSubjectIds: state.selectedSubjectIds
      });

      // 2. Submit form
      const payload = {
        name: student.name,
        registrationNumber: student.registrationNumber || student.rollNumber
      };

      const submitted = await ExamFormService.submitExamForm(form.id, payload);

      state.reviewFormData = submitted;
      state.viewMode = 'success';
      if (submitted.isAutoApproved) {
        UIService.showToast("Exam form auto-approved! Hall ticket generated.", "success");
      } else {
        UIService.showToast("Exam form submitted for Admin review & eligibility clearance.", "info");
      }
      if(state.active)refresh();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
    }
  }

  function viewSubmittedForm(id:string) {
    state.viewingSubmissionId = id;
    state.viewMode = 'view_form';
    if(state.active)refresh();
  }

  function backToFill() {
    state.viewMode = 'fill';
    if(state.active)refresh();
  }

  function backToDashboard() {
    state.viewMode = 'dashboard';
    if(state.active)refresh();
  }

  // Helper date formatter
  function formatDateDisplay(dateStr:string) {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = parts[0];
    const month = months[parseInt(parts[1], 10) - 1];
    const day = parts[2];
    return `${day} ${month} ${year}`;
  }

    const user = authService.getCurrentUser();
    if (!user) return (<><div>Please log in.</div></>);

    if (state.loading && !state.initialized) {
      return (<><div style={{padding: "3rem", textAlign: "center"}}>
                <div className="spinner" style={{border: "4px solid #F1F5F9", borderTop: "4px solid var(--color-primary)", borderRadius: "50%", width: "40px", height: "40px", animation: "spin 1s linear infinite", margin: "0 auto"}}></div>
                <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading examination form...</p>
              </div></>);
    }

    if (state.error) {
      return (<><div style={{padding: "3rem", textAlign: "center", color: "var(--color-danger)"}}>
                <Icon name="alert-circle" style={{width: "48px", height: "48px", marginBottom: "1rem", color: "var(--color-danger)"}} />
                <p>{state.error}</p>
                <button className="btn-primary" style={{marginTop: "1rem", marginLeft: "auto", marginRight: "auto"}} data-action="ExamFormView.retry" onClick={() => { retry() }}>Try Again</button>
              </div></>);
    }

    if (!state.student) {
      return (<><div className="card" style={{padding: "2rem", textAlign: "center", color: "var(--color-danger)"}}>Student profile not found.</div></>);
    }

    if (state.viewMode === 'fill') {
      return renderFillForm(state.student);
    } else if (state.viewMode === 'review') {
      return renderReviewForm(state.student);
    } else if (state.viewMode === 'success') {
      return renderSuccessState(state.student);
    } else if (state.viewMode === 'view_form') {
      return renderViewFormDetails(state.student);
    } else {
      return renderDashboard(state.student);
    }
}
