import { useLayoutEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'
import { openImport } from './BulkImportModal'
import { useRoster } from './useRoster'

export function StudentsView() {
  const {rows,setRows,cache,menu,setMenu,drawer,setDrawer,loading,more,hasMore,error,active,load,toggleActionMenu} = useRoster(async cursor=>{
    const page = await studentService.loadStudents(cursor,50)
    return {...page,rows:page.students || []}
  })
  function closeDetailsDrawer(){setDrawer(null)}
  const [sections,setSections] = useState<string[]>([])
  function onDepartmentChange() {
    const dept=field('student-dept-filter')
    const known=classService.getClasses().filter(c=>c.department===dept).map(c=>c.section).filter(Boolean)
    const choices=known.length ? known : cache.current.filter(s=>s.department===dept).map(s=>s.section).filter(Boolean)
    setSections(dept ? [...new Set(choices)].sort() : [])
    const select=document.getElementById('student-section-filter')
    if (select instanceof HTMLSelectElement) select.value=''
    applyFilters()
  }
  function applyFilters() {
    const q=field('student-search').toLowerCase()
    const dept=field('student-dept-filter')
    const sec=field('student-section-filter')
    let filtered=cache.current

    if (dept) {
      filtered = filtered.filter(s => s.department === dept);
    }

    if (sec) {
      filtered = filtered.filter(s => s.section === sec);
    }

    if (q) {
      filtered = filtered.filter(s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.rollNumber || s.rollNo || '').toLowerCase().includes(q) ||
        (s.registrationNumber || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q)
      );
    }

    setRows(filtered)
  }
  function updateEmail() {
    const preview = studentService.generateOfficialEmail(field('m-stu-firstname'),field('m-stu-year'),field('m-stu-dept'),field('m-stu-reg'))
    const input = document.getElementById('m-stu-preview-email')
    if(input instanceof HTMLInputElement) input.value=preview || 'Pending...'
  }
  function openAddModal() {
    const depts = departmentService.getDepartments();

    const html = (<><form id="add-student-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-section">
          <div className="form-section-title">Personal Information</div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">First Name *</label>
              <input type="text" id="m-stu-firstname" onInput={updateEmail} className="form-input" placeholder="e.g. Rahul" required />
            </div>
            <div className="form-group">
              <label className="form-label">Last Name / Full Name *</label>
              <input type="text" id="m-stu-name" className="form-input" placeholder="e.g. Rahul Sharma" required />
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Academic Information</div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Enrollment Year *</label>
              <select id="m-stu-year" onInput={updateEmail} defaultValue="2025" className="form-select">
                <option value="2024">2024</option>
                <option value="2025">2025</option>
                <option value="2026">2026</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Department *</label>
              <select id="m-stu-dept" onInput={updateEmail} defaultValue="" className="form-select">
                <option value="" disabled>Select Department ▼</option>
                {depts.map(d => (<option key={d.id} value={d.name}>{d.name} ({d.code})</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Semester *</label>
              <select id="m-stu-sem" defaultValue="" className="form-select">
                <option value="" disabled>Select Semester ▼</option>
                {[1,2,3,4,5,6,7,8].map(s => (<option key={s} value={s}>{s}</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Section *</label>
              <select id="m-stu-sec" defaultValue="" className="form-select">
                <option value="" disabled>Select Section ▼</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Roll Number *</label>
              <input type="text" id="m-stu-roll" className="form-input" placeholder="e.g. 25eptcs006" required />
            </div>
            <div className="form-group">
              <label className="form-label">Registration Number *</label>
              <input type="text" id="m-stu-reg" onInput={updateEmail} className="form-input" placeholder="e.g. PIET25CS006" required />
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Account Information</div>
          <div className="form-group">
            <label className="form-label">Official Email (Auto-generated)</label>
            <div style={{position: "relative"}}>
              <Icon name="mail" style={{position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-primary)", width: "16px", height: "16px"}} />
              <input type="email" id="m-stu-preview-email" className="form-input" readOnly placeholder="Will be generated automatically..." style={{paddingLeft: "2.5rem", backgroundColor: "var(--color-app-bg)", fontFamily: "monospace", color: "var(--color-primary)", fontWeight: "600"}} />
            </div>
          </div>
        </div>
      </form></>);

    openReactModal("Add New Student", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Student", className: "btn-primary", onClick: () => saveNewStudent() }
    ]);
  }
  async function saveNewStudent() {
    const studentData = {
      firstName: field('m-stu-firstname'),
      name: field('m-stu-name'),
      rollNumber: field('m-stu-roll'),
      registrationNumber: field('m-stu-reg'),
      department: field('m-stu-dept'),
      enrollmentYear: field('m-stu-year'),
      semester: field('m-stu-sem'),
      section: field('m-stu-sec')
    };

    try {
      const addedStu = await studentService.addStudent(studentData);
      if (!active.current) return
      UIService.closeModal();
      UIService.showToast(
        addedStu.activationEmailSent
          ? `Student provisioned (${addedStu.email}). Password setup link sent.`
          : `Student provisioned (${addedStu.email}). Ask student to use 'Forgot Password' if activation email is delayed.`,
        "success"
      );
      load(false); // Refresh list
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
    }
  }

  async function openEditModal(docId:string) {
    // Fetch current data from Firestore, NOT from cache
    let stu;
    try {
      stu = await studentService.getStudentById(docId);
      if (!active.current) return
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      return;
    }
    if (!stu) {
      UIService.showToast("Student not found.", "danger");
      return;
    }

    const html = (<><form id="edit-student-form">
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">First Name</label>
            <input type="text" id="m-edit-firstname" className="form-input" defaultValue={stu.firstName || (stu.name || '').split(' ')[0]} />
          </div>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input type="text" id="m-edit-name" className="form-input" defaultValue={stu.name || ''} />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Registration Number</label>
            <input type="text" id="m-edit-reg" className="form-input" defaultValue={stu.registrationNumber || ''} />
          </div>
          <div className="form-group">
            <label className="form-label">Roll Number (Cannot Edit)</label>
            <input type="text" id="m-edit-roll" className="form-input" defaultValue={stu.rollNumber || stu.rollNo || ''} disabled />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Semester</label>
            <select id="m-edit-sem" defaultValue={Number(stu.semester)} className="form-select">
              {[1,2,3,4,5,6,7,8].map(s => (<option key={s} value={s}>{s}</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Section</label>
            <select id="m-edit-sec" defaultValue={stu.section} className="form-select">
              {['A','B','C'].map(s => (<option key={s} value={s}>{s}</option>))}
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Status</label>
          <select id="m-edit-status" defaultValue={stu.status} className="form-select">
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <div className="form-grid-2" style={{marginTop: "0.75rem"}}>
          <div className="form-group">
            <label className="form-label" style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
              <input type="checkbox" id="m-edit-hold" defaultChecked={stu.academicHold === true} />
              Academic Hold (Blocks Semester Promotion)
            </label>
          </div>
          <div className="form-group">
            <label className="form-label">Hold Reason (if held)</label>
            <input type="text" id="m-edit-hold-reason" className="form-input" defaultValue={stu.academicHoldReason || ''} placeholder="e.g. Pending discipline / fee clearance" />
          </div>
        </div>
        <div style={{marginTop: "0.75rem", padding: "0.75rem", background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: "6px"}}>
          <small style={{color: "#B45309", display: "block", marginBottom: "0.25rem"}}>Immutable Account Email:</small>
          <strong style={{color: "#B45309"}} id="m-edit-preview-email">{stu.email || ''}</strong>
        </div>
      </form></>);

    openReactModal("Edit Student Details", html, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Update Student", className: "btn-primary", onClick: async () => {
        try {
          const fn = field('m-edit-firstname');
          const reg = field('m-edit-reg');
          const isHold = document.querySelector<HTMLInputElement>('#m-edit-hold')?.checked === true;
          const holdReason = field('m-edit-hold-reason').trim();

          await studentService.updateStudent(docId, {
            firstName: fn,
            name: field('m-edit-name'),
            registrationNumber: reg,
            semester: Number(field('m-edit-sem')),
            section: field('m-edit-sec'),
            status: field('m-edit-status'),
            academicHold: isHold,
            academicHoldReason: isHold ? holdReason : ''
          });
      if (!active.current) return
          UIService.closeModal();
          UIService.showToast("Student updated successfully.", "success");
          load(false); // Refresh list
        } catch (e) {
          UIService.showToast((e instanceof Error ? e.message : String(e)), "danger");
        }
      }}
    ]);
  }

  function deleteStudent(docId:string) {
    UIService.showConfirm("Delete Student?", "Are you sure you want to delete this student? This action cannot be undone.", async () => {
      try {
        await studentService.deleteStudent(docId);
      if (!active.current) return
        UIService.showToast("Student deleted successfully.", "success");
        load(false); // Refresh list
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      }
    });
  }

  async function openDetailsDrawer(id:string) {
    setMenu(undefined)
    let s = cache.current.find(x => x.id === id);
    try {
      const full = await studentService.getStudentById(id);
      if (!active.current) return
      if (full) s = full;
    } catch (_) {}
    if (!s) return;

    const addlEntries = s.additionalInfo && typeof s.additionalInfo === 'object'
      ? Object.entries(s.additionalInfo)
      : [];

    const details = (<><div style={{textAlign: "center", marginBottom: "1.5rem"}}>
        <div style={{width: "72px", height: "72px", borderRadius: "50%", background: "var(--color-primary)", color: "#FFF", fontSize: "1.75rem", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 0.75rem auto"}}>
          {(s.name || 'U').charAt(0).toUpperCase()}
        </div>
        <h4 style={{fontSize: "1.2rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0"}}>{s.name || 'N/A'}</h4>
        <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)"}}>{s.email || 'N/A'}</div>
        {s.academicHold ? (<><div style={{marginTop: "0.5rem"}}><span className="status-badge absent">ACADEMIC HOLD{s.academicHoldReason ? ': ' + s.academicHoldReason : ''}</span></div></>) : ''}
      </div>

      <div style={{marginBottom: "1.25rem"}}>
        <h4 style={{marginBottom: "0.75rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.4rem"}}>Academic &amp; Admission</h4>
        <div className="detail-group"><div className="detail-label">Programme / Branch</div><div className="detail-value">{s.programme || 'B.Tech'} • {s.branch || s.department || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Enrollment No</div><div className="detail-value">{s.enrollmentNumber || s.registrationNumber || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Roll Number</div><div className="detail-value">{s.rollNumber || s.rollNo || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Registration No</div><div className="detail-value">{s.registrationNumber || s.registrationNo || 'N/A'}</div></div>
        <div className="detail-group"><div className="detail-label">Semester / Section</div><div className="detail-value">Semester {s.currentSemester || s.semester || '-'} • Section {s.section || '-'}</div></div>
        <div className="detail-group"><div className="detail-label">Admission No / Date</div><div className="detail-value">{s.admissionNumber || 'N/A'} ({s.admissionDate || '—'})</div></div>
        <div className="detail-group"><div className="detail-label">Academic Year</div><div className="detail-value">{s.academicYear || s.enrollmentYear || 'N/A'}</div></div>
      </div>

      <div style={{marginBottom: "1.25rem"}}>
        <h4 style={{marginBottom: "0.75rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.4rem"}}>Personal, Contact, Parent &amp; Address</h4>
        <div className="detail-group"><div className="detail-label">DOB / Gender</div><div className="detail-value">{s.dob || s.dateOfBirth || '—'} • {s.gender || '—'}</div></div>
        <div className="detail-group"><div className="detail-label">Mobile</div><div className="detail-value">{s.phone || '—'}</div></div>
        <div className="detail-group"><div className="detail-label">Father / Mother</div><div className="detail-value">{s.fatherName || '—'} ({s.fatherPhone || '—'}) / {s.motherName || '—'}</div></div>
        <div className="detail-group"><div className="detail-label">Permanent Address</div><div className="detail-value">{s.permanentAddress || '—'}</div></div>
        <div className="detail-group"><div className="detail-label">City / State / PIN</div><div className="detail-value">{s.city || '—'}, {s.state || '—'} - {s.pinCode || '—'}</div></div>
        {addlEntries.map(([k, v]) => (<div key={k} className="detail-group"><div className="detail-label">{k}</div><div className="detail-value">{String(v)}</div></div>))}
      </div>

      <div>
        <h4 style={{marginBottom: "0.75rem", color: "var(--color-primary)", borderBottom: "1px solid #E2E8F0", paddingBottom: "0.4rem"}}>System Status</h4>
        <div className="detail-group">
          <div className="detail-label">Account Status</div>
          <div className="detail-value"><span className={`status-badge ${s.status === 'ACTIVE' ? 'present' : 'absent'}`}>{s.status || 'N/A'}</span></div>
        </div>
      </div></>);

    setDrawer(details)
  }
  async function openPromotionModal() {
    if (typeof SemesterPromotionService === 'undefined') {
      UIService.showToast('SemesterPromotionService is not loaded.', 'danger');
      return;
    }
    const depts = (typeof departmentService !== 'undefined' && departmentService.getDepartments)
      ? departmentService.getDepartments()
      : [];
    const istToday = SemesterPromotionService.getCurrentISTDate();
    const curYear = (window.PAMS_CONFIG && window.PAMS_CONFIG.ACADEMIC_YEAR) || '2025–26';

    let preview: (node:React.ReactNode)=>void = ()=>{}
    function Preview() {
      const [content,update] = useState<React.ReactNode>()
      useLayoutEffect(()=>{preview=update},[])
      return content
    }
    const modalHtml = (<><div style={{fontSize: "0.88rem", lineHeight: "1.5"}}>
        <div style={{background: "#FFFBEB", border: "1px solid #FDE68A", color: "#92400E", padding: "0.75rem 0.9rem", borderRadius: "8px", marginBottom: "1rem", fontSize: "0.82rem"}}>
          <strong>Scheduler Notice (Asia/Kolkata IST):</strong> Unattended background execution requires deploying the external Cloudflare Cron Worker (or Blaze Cloud Scheduler). Manual Dry-Run Cohort Preview &amp; Controlled Promotion run idempotently here without overwriting historical records.
        </div>

        <form id="promo-config-form" onSubmit={event => { event.preventDefault() }}>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Programme</label>
              <select id="promo-prog" className="form-select">
                <option value="B.Tech">B.Tech (8 Semesters)</option>
                <option value="BCA">BCA (6 Semesters)</option>
                <option value="B.Sc">B.Sc (6 Semesters)</option>
                <option value="M.Tech">M.Tech (4 Semesters)</option>
                <option value="MCA">MCA (4 Semesters)</option>
                <option value="MBA">MBA (4 Semesters)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <select id="promo-dept" className="form-select">
                <option value="ALL">All Departments</option>
                {depts.map(d => (<option key={d.id} value={d.name}>{d.name}</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Current Semester</label>
              <select id="promo-cur-sem" defaultValue="2" className="form-select" data-action="updateSemester" onChange={event => { updateSemester(event.currentTarget.value) }}>
                {[1, 2, 3, 4, 5, 6, 7].map(s => (<option key={s} value={s}>Semester {s}</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Target Semester</label>
              <input type="number" id="promo-tgt-sem" className="form-input" defaultValue="3" min="2" max="8" />
            </div>
            <div className="form-group">
              <label className="form-label">Target Academic Year</label>
              <input type="text" id="promo-year" className="form-input" defaultValue={curYear} />
            </div>
            <div className="form-group">
              <label className="form-label">Scheduled Date (Asia/Kolkata)</label>
              <input type="date" id="promo-date" className="form-input" defaultValue={istToday} />
            </div>
          </div>

          <div className="form-group" style={{marginTop: "0.5rem"}}>
            <label className="form-label">Backlog / Failed Student Policy</label>
            <select id="promo-backlog" className="form-select">
              <option value="HOLD_PENDING_POLICY">Hold Backlog Students (Pending Explicit Policy)</option>
              <option value="PROMOTE_WITH_CARRYOVER">Promote with Carryover Backlogs</option>
            </select>
          </div>
        </form>

        <div id="promo-preview-box" style={{marginTop: "0.85rem"}}><Preview /></div>
      </div></>);

    const readFormConfig = () => ({
      programme: field('promo-prog'),
      department: field('promo-dept'),
      currentSemester: Number(field('promo-cur-sem')),
      targetSemester: Number(field('promo-tgt-sem')),
      academicYear: field('promo-year').trim(),
      targetAcademicYear: field('promo-year').trim(),
      scheduledPromotionDate: field('promo-date'),
      backlogPolicy: field('promo-backlog')
    });

    openReactModal('Automatic Semester Promotion', modalHtml, [
      { text: 'Close', className: 'btn-secondary', onClick: () => UIService.closeModal() },
      {
        text: 'Preview Cohort (Dry Run)',
        className: 'btn-secondary',
        onClick: async () => {
          try {
            const cfg = readFormConfig();
            await SemesterPromotionService.savePromotionConfig(cfg);
            const res = await SemesterPromotionService.previewPromotionCohort(cfg);
              const result = (<><div style={{background: "#F8FAFC", border: "1px solid #CBD5E1", borderRadius: "8px", padding: "0.75rem"}}>
                  <div><strong>Job ID:</strong> <code>{res.jobId}</code> | <strong>IST Today:</strong> {res.istDateNow}</div>
                  <div style={{marginTop: "0.4rem"}}>
                    Matched: <strong>{res.matchedTotal}</strong> |
                    Eligible: <strong style={{color: "#166534"}}>{res.eligible.length}</strong> |
                    Academic Hold: <strong style={{color: "#B91C1C"}}>{res.heldAcademicHold.length}</strong> |
                    Backlog Held: <strong style={{color: "#92400E"}}>{res.heldBacklogPolicyRequired.length}</strong> |
                    Already Promoted: <strong>{res.alreadyPromoted.length}</strong>
                  </div>
                </div></>);
            preview(result)
            UIService.showToast('Promotion configuration saved & cohort previewed.', 'info');
          } catch (err) {
            UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Preview failed.', 'danger');
          }
        }
      },
      {
        text: 'Execute Promotion',
        className: 'btn-primary',
        onClick: async () => {
          try {
            const cfg = readFormConfig();
            const saved = await SemesterPromotionService.savePromotionConfig(cfg);
            const result = await SemesterPromotionService.executeControlledPromotion(saved.id);
            UIService.showToast(`Promotion job ${result.status}: ${result.promotedCount} promoted.`, 'success');
            UIService.closeModal();
            load(false);
          } catch (err) {
            UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Promotion execution failed.', 'danger');
          }
        }
      }
    ]);
  }

  function updateSemester(value:string) {
    const target=document.getElementById('promo-tgt-sem')
    if (target instanceof HTMLInputElement) target.value=String(Number(value)+1)
  }

    const departments = departmentService.getDepartments();

    return (<><div className="page-header">
        <h1>Student Management</h1>
        <p>View, enroll, search, edit, and delete student records.</p>
      </div>

      <div className="toolbar" style={{display: "flex", flexDirection: "column", gap: "1.25rem", marginBottom: "1.5rem"}}>

        <div className="glass-panel" style={{display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", padding: "1rem", background: "white"}}>
          <div style={{flex: "2 1 240px", position: "relative", minWidth: "240px"}}>
            <Icon name="search" style={{position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)", width: "16px", height: "16px"}} />
            <input type="text" id="student-search" className="form-control" style={{width: "100%", paddingLeft: "36px"}} placeholder="Search name, roll no..." data-action="StudentsView.applyFilters" onKeyUp={() => { applyFilters() }} />
          </div>
          <div style={{flex: "1 1 180px", minWidth: "160px"}}>
            <select id="student-dept-filter" className="form-control" style={{width: "100%"}} data-action="StudentsView.onDepartmentChange" onChange={() => { onDepartmentChange() }}>
              <option value="">All Departments</option>
              {departments.map(d => (<option key={d.id} value={d.name}>{d.name}</option>))}
            </select>
          </div>
          <div style={{flex: "1 1 180px", minWidth: "160px"}}>
            <select id="student-section-filter" className="form-control" style={{width: "100%"}} data-action="StudentsView.applyFilters" onChange={() => { applyFilters() }}>
              <option value="">All Sections</option>{sections.map(sec=><option key={sec} value={sec}>Section {sec}</option>)}
            </select>
          </div>
        </div>


        <div style={{display: "flex", gap: "0.75rem", flexWrap: "wrap"}}>
          <button className="btn-primary" data-action="StudentsView.openAddModal" onClick={() => { openAddModal() }}>
            <Icon name="user-plus" /> Enroll Student
          </button>
          <button className="btn-secondary" data-action="BulkImportModal.open" onClick={() => { openImport('STUDENT',()=>load()) }} style={{background: "#F8FAFC", borderColor: "#CBD5E1", color: "var(--color-navy-dark)"}}>
            <Icon name="upload-cloud" /> Import Students (Excel / CSV)
          </button>
          <button className="btn-secondary" data-action="ExcelImportService.downloadStudentTemplate" onClick={() => { ExcelImportService.downloadStudentTemplate() }} style={{background: "#F8FAFC", borderColor: "#CBD5E1", color: "var(--color-navy-dark)"}}>
            <Icon name="download" /> Download 7-Cat Template
          </button>
          <button className="btn-secondary" data-action="StudentsView.openPromotionModal" onClick={() => { openPromotionModal() }} style={{background: "#F8FAFC", borderColor: "#CBD5E1", color: "var(--color-navy-dark)"}}>
            <Icon name="graduation-cap" /> Semester Promotion
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table" id="students-table">
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Student Info</th>
              <th>Department</th>
              <th>Class/Section</th>
              <th>Status</th>
              <th style={{width: "50px"}}></th>
            </tr>
          </thead>
          <tbody id="students-table-body">
            {loading ? (<><tr>
            <td colSpan={6} style={{textAlign: "center"}}>
              <div style={{display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.5rem"}}>
                <Icon name="loader" className="spin" style={{width: "28px", height: "28px", color: "var(--color-primary)"}} />
                <span style={{color: "var(--color-text-muted)", fontWeight: "600"}}>Loading Students...</span>
              </div>
            </td>
          </tr></>) : error !== undefined ? (<><tr>
            <td colSpan={6} style={{textAlign: "center"}}>
              <div style={{display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem"}}>
                <Icon name="alert-circle" style={{width: "32px", height: "32px"}} />
                <div>
                  <strong>Unable to load student records</strong>
                  <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "0.25rem"}}>{error || "Please check your network connection."}</div>
                </div>
                <button className="btn-primary" data-action="StudentsView.load" onClick={() => { load(false) }} style={{marginTop: "0.5rem"}}>
                  <Icon name="refresh-cw" /> Retry
                </button>
              </div>
            </td>
          </tr></>) : rows.length === 0 ? (<><tr><td colSpan={6} style={{textAlign: "center"}}>No student records found.</td></tr></>) : rows.map(s => (<tr key={s.id}>
          <td><strong>{s.rollNumber || s.rollNo || '-'}</strong></td>
          <td>
            <div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{s.name || 'N/A'}</div>
            <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)"}}>{s.email || 'N/A'}</div>
          </td>
          <td>{s.department || 'N/A'}</td>
          <td>Sem {s.semester || '-'} - Sec {s.section || '-'}</td>
          <td><span className={`status-badge ${s.status === 'ACTIVE' ? 'present' : 'absent'}`}>{s.status || 'N/A'}</span></td>
          <td>
            <div className="action-menu-container">
              <button type="button" className="btn-icon" aria-label="More actions" title="More actions" data-action="StudentsView.toggleActionMenu" onClick={event => { toggleActionMenu(s.id, event) }}>
                <Icon name="more-vertical" />
              </button>
              <div className={menu === s.id ? "action-menu-dropdown active" : "action-menu-dropdown"} id={`action-menu-${s.id}`}>
                <button className="action-menu-item" data-action="StudentsView.openDetailsDrawer" onClick={() => { openDetailsDrawer(s.id) }}>
                  <Icon name="eye" style={{width: "16px"}} /> View Details
                </button>
                <button className="action-menu-item" data-action="StudentsView.openEditModal" onClick={() => { openEditModal(s.id) }}>
                  <Icon name="edit-2" style={{width: "16px"}} /> Edit Student
                </button>
                <button className="action-menu-item danger" data-action="StudentsView.deleteStudent" onClick={() => { deleteStudent(s.id) }}>
                  <Icon name="trash-2" style={{width: "16px"}} /> Delete Student
                </button>
              </div>
            </div>
          </td>
        </tr>))}
          </tbody>
        </table>
        <div id="student-load-more-container" style={{textAlign: "center", padding: "1rem", display: hasMore ? "block" : "none"}}>
          <button id="student-load-more-btn" className="btn-secondary" data-action="StudentsView.load" onClick={() => { load(true) }}>{more ? (<><Icon name="loader" className="spin" style={{width: "16px", height: "16px"}} /> Loading...</>) : 'Load More'}</button>
        </div>
      </div>


      <div className={drawer ? "drawer-overlay active" : "drawer-overlay"} id="student-details-drawer" onClick={event => { if(event.target===event.currentTarget) closeDetailsDrawer() }}>
        <div className="drawer-panel">
          <div className="drawer-header">
            <h3 className="drawer-title">Student Profile</h3>
            <button type="button" className="btn-close" aria-label="Close student profile" data-action="StudentsView.closeDetailsDrawer" onClick={() => { closeDetailsDrawer() }}><Icon name="x" aria-hidden="true" /></button>
          </div>
          <div className="drawer-body" id="student-details-content">{drawer}
          </div>
          <div className="drawer-footer">
            <button className="btn-secondary" data-action="StudentsView.closeDetailsDrawer" onClick={() => { closeDetailsDrawer() }}>Close</button>
          </div>
        </div>
      </div></>);
}
