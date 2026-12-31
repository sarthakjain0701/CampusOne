import { useReducer, useState, useLayoutEffect } from 'react'
import { router, type Screen } from '../routing/router'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'

function confirmAttendance(title:string, body:React.ReactNode, confirm:()=>void){
  openReactModal(title,body,[
    {text:'Cancel',className:'btn-secondary',onClick:()=>UIService.closeModal()},
    {text:'Confirm',className:'btn-primary',onClick:()=>{UIService.closeModal();confirm()}}
  ])
}

function denied(message:string){

    return (<><div className="card" style={{padding: "3.5rem 2rem", textAlign: "center", background: "#FFFFFF", border: "1px solid #FECACA", boxShadow: "0 4px 6px -1px rgba(239,68,68,0.1)", margin: "1.5rem 0"}}>
        <div style={{width: "60px", height: "60px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.25rem auto"}}>
          <Icon name="shield-alert" style={{width: "32px", height: "32px"}} />
        </div>
        <h2 style={{fontSize: "1.4rem", fontWeight: "800", color: "#991B1B", margin: "0 0 0.5rem 0"}}>Access Denied</h2>
        <p style={{color: "#475569", fontSize: "0.95rem", maxWidth: "480px", margin: "0 auto 1.5rem auto"}}>
          {message}
        </p>
        <button className="btn-secondary" data-action="window.history.back" onClick={() => { window.history.back(); router.renderCurrentView(); }} style={{fontWeight: "700"}}>
          <Icon name="arrow-left" style={{width: "16px", height: "16px", display: "inline"}} /> Go Back
        </button>
      </div></>);
}

type Session = {
  selectedClassId:string; selectedSubjectId:string; selectedDate:string
  studentState:Record<string,string>; originalStudentState:Record<string,string>
  mode:string|null; loading:boolean; hasAccess:boolean; saving:boolean; checking:boolean
  existingRecords:DocumentFields[]; _students:DocumentFields[]
  _classes:DocumentFields[]; _subjects:DocumentFields[]
  explicitSubjectRequested:boolean; invalidSubjectError:string|null; subjectLoadError:string|null
  authorizedClasses:string[]; authorizedSubjects:string[]
  request:number; active:boolean
}

export function MarkAttendanceView({screen}:{screen:Screen}) {
  return <AttendanceSession key={screen.layout} screen={screen}/>
}

function AttendanceSession({screen}:{screen:Screen}) {
  const {user}=screen
  const [,refresh]=useReducer(n=>n+1,0)
  const [model]=useState<Session>(()=>{
    const params=router.viewParams
    const reqSubject = params.subjectId !== undefined && params.subjectId !== null ? String(params.subjectId).trim() : ''
    return {
      selectedClassId: String(params.classId || (user.role==='STUDENT' && user.classId) || ''),
      selectedSubjectId: reqSubject,
      explicitSubjectRequested: reqSubject.length > 0,
      invalidSubjectError: null,
      subjectLoadError: null,
      selectedDate:String(params.date || new Date().toISOString().split('T')[0]),
      mode:user.role==='STUDENT' ? 'VIEW' : params.mode ? String(params.mode) : null,
      studentState:{},originalStudentState:{},existingRecords:[],_students:[],
      _classes:[],_subjects:[],
      authorizedClasses:[],authorizedSubjects:[],
      loading:true,hasAccess:false,saving:false,checking:false,request:0,active:false
    }
  })
  useLayoutEffect(()=>{
    model.active=true
    let cancelled=false
    queueMicrotask(()=>{if(!cancelled)void fetchData()})
    return ()=>{
      cancelled=true
      model.request++
      model.active=false
    }
  },[model])

  async function fetchData(){
    const request=++model.request
    model.loading=true
    refresh()
    try {
      model.invalidSubjectError = null
      model.subjectLoadError = null
      let classes = classService.getClassesFromFirestore ? await classService.getClassesFromFirestore().catch(()=>classService.getClasses()) : classService.getClasses();
      if (model.request !== request) return;
      let subjects: DocumentFields[] = [];
      try {
        subjects = subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : subjectService.getSubjects();
      } catch (subErr) {
        if (model.request !== request) return;
        model.subjectLoadError = 'Unable to load subjects from the database. Please retry.';
        model.hasAccess = false;
        model._students = [];
        model.existingRecords = [];
        throw subErr;
      }
      if (model.request !== request) return;
      model._classes = classes;
      model._subjects = subjects;

      if (!model.selectedClassId || !classes.some(c => c.id === model.selectedClassId)) {
        model.selectedClassId = classes[0] ? classes[0].id : '';
      }
      if (model.explicitSubjectRequested) {
        if (!subjects.some(s => s.id === model.selectedSubjectId)) {
          model.invalidSubjectError = 'The requested subject could not be found or is unavailable.';
          model.hasAccess = false;
          model._students = [];
          model.existingRecords = [];
          return;
        }
      } else if (!model.selectedSubjectId || !subjects.some(s => s.id === model.selectedSubjectId)) {
        model.selectedSubjectId = subjects[0] ? subjects[0].id : '';
      }

      if (AuthorizationService.isAcademicStaff(user)) {
        if (window.MasterTimetableService) {
          const facIds = window.MasterTimetableService.resolveAuthorizedFacultyIds
            ? await window.MasterTimetableService.resolveAuthorizedFacultyIds(user)
            : [String(user.uid || user.id || '')].filter(Boolean);
          if (model.request !== request) return;
          const schedule = await window.MasterTimetableService.getFacultyScheduleForDate(facIds, model.selectedDate);
          if (model.request !== request) return;
          model.hasAccess = schedule.some(s => (s.sectionId === model.selectedClassId || s.classId === model.selectedClassId) && s.subjectId === model.selectedSubjectId);
        } else {
          model.hasAccess = true;
        }
      } else {
        model.hasAccess = true;
      }

      if (model.selectedClassId && model.selectedSubjectId && model.selectedDate) {
        const records = await attendanceService.getSessionAttendance(model.selectedClassId, model.selectedSubjectId, model.selectedDate);
        if (model.request !== request) return;
        model.existingRecords = records;
      } else {
        model.existingRecords = [];
      }

      if (user.role === 'STUDENT') {
        const profile = await studentService.getStudentById(user.email!);
        if (model.request !== request) return;
        const ownRecord = model.existingRecords[0];
        model._students = profile && (profile.classId === model.selectedClassId || ownRecord) ? [profile] : [];
        model.studentState = profile ? { [profile.id]: ownRecord?.status || 'NOT_MARKED' } : {};
      } else if (model.selectedClassId) {
        const students = await studentService.getStudentsByClassId(model.selectedClassId);
        if (model.request !== request) return;
        model._students = students;
      } else {
        model._students = [];
      }

      // Initialize state based on existing records if not already initialized
      if (!model.mode || (Object.keys(model.studentState).length === 0 && model.existingRecords.length > 0)) {
        model.studentState = {};
        if (model.existingRecords && model.existingRecords.length > 0) {
          model.mode = 'VIEW';
          model.existingRecords.forEach(record => {
            model.studentState[record.studentId] = record.status;
          });
        } else {
          model.mode = 'MARK';
          const students = model._students || [];
          students.forEach(s => {
            model.studentState[s.id] = 'NOT_MARKED';
          });
        }
      }

      // History explicitly chooses View or Edit. Hydrate the records before
      // taking the edit snapshot so Cancel can restore their original values.
      if(request===1 && user.role!=='STUDENT' && router.viewParams.mode==='EDIT'){
        model.mode='EDIT'
        model.originalStudentState={...model.studentState}
      }
      if(AuthorizationService.isAcademicStaff(user) && !window.MasterTimetableService){
        model.authorizedClasses=await AuthorizationService.getAuthorizedClassIds(user)
        model.authorizedSubjects=await AuthorizationService.getAuthorizedSubjectIds(user)
      }
      if (!Object.keys(model.studentState).length && model.mode==='MARK'){
        for (const student of model._students) model.studentState[student.id]='NOT_MARKED'
      }
    } catch (err) {
      console.error('Failed to load attendance session:',err)
    } finally {
      if(model.request===request){model.loading=false;refresh()}
    }
  }

  function onFilterChange(){
    model.selectedClassId=field('sel-att-class')
    model.selectedSubjectId=field('sel-att-subject')
    model.explicitSubjectRequested=model.selectedSubjectId.length>0
    model.invalidSubjectError=null
    model.subjectLoadError=null
    model.selectedDate=field('sel-att-date')
    model.mode=user.role==='STUDENT'?'VIEW':null
    model.studentState={}
    model._students=[]
    model.existingRecords=[]
    model.hasAccess=false
    void fetchData()
  }
  function setStatus(studentId:string,status:string) {
    if(model.mode==='VIEW')return
    model.studentState[studentId]=status
    refresh()
  }
  function markAll(status:string) {
    Object.keys(model.studentState).forEach(id=>setStatus(id,status))
  }
  function editAttendance(){
    model.mode='EDIT'
    model.originalStudentState={...model.studentState}
    refresh()
  }
  function cancelEdit(){
    model.mode='VIEW'
    model.studentState={...model.originalStudentState}
    refresh()
  }
  async function promptSave(){
    if (model.saving || model.checking || user.role==='STUDENT')return
    if (model.invalidSubjectError || model.subjectLoadError || !model.selectedSubjectId) {
      UIService.showToast(model.invalidSubjectError || model.subjectLoadError || "Please select a valid subject.", "warning");
      return;
    }
    const request=model.request
    const students = model._students || [];
    if (students.length === 0) {
      UIService.showToast("No students to save attendance for.", "warning");
      return;
    }

    if (model.mode === 'MARK') {
      model.checking=true
      let isDuplicate
      try {isDuplicate = await attendanceService.checkDuplicateAttendance(model.selectedClassId, model.selectedSubjectId, model.selectedDate);
      }finally{model.checking=false}
      if(request!==model.request)return
      if (isDuplicate) {
        UIService.showToast("Attendance has already been recorded for this class and date.", "warning");
      }
    }

    const notMarkedStudents = students.filter(s => model.studentState[s.id] === 'NOT_MARKED' || !model.studentState[s.id]);
    
    if (notMarkedStudents.length > 0) {
      confirmAttendance(
        "Incomplete Attendance",
        <><p style={{color:'var(--color-navy-dark)',fontSize:'0.95rem'}}>
          <strong>{notMarkedStudents.length} students are not marked.</strong><br/><br/>They will be automatically marked <strong>ABSENT</strong>.<br/>Continue?<br/>
        </p><div style={{maxHeight:100,overflowY:'auto',marginTop:10,fontSize:'0.85rem',color:'#64748b'}}>
          {notMarkedStudents.map((student,i)=><span key={student.id}>{i>0 && <br/>}{student.name}</span>)}
        </div><p/></>,
        () => {
          // Automatically mark unmarked students as ABSENT
          notMarkedStudents.forEach(s => {
            setStatus(s.id, 'ABSENT');
          });
          void executeSave(students,request);
        }
      );
    } else {
      const presentCount = Object.values(model.studentState).filter(s => s === 'PRESENT').length;
      const absentCount = students.length - presentCount;
      const formattedDate = new Date(model.selectedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

      const title = model.mode === 'EDIT' ? "Confirm Attendance Update" : "Confirm Attendance Submission";
      const msg = <p style={{color:'var(--color-navy-dark)',fontSize:'0.95rem'}}>
        {model.mode==='EDIT'?'Are you sure you want to update attendance for ':'Save attendance record for '}<strong>{formattedDate}</strong>?<br/><br/>
        Present: <strong style={{color:'var(--color-success)'}}>{presentCount}</strong> | Absent: <strong style={{color:'var(--color-danger)'}}>{absentCount}</strong> | Total: <strong>{students.length}</strong>
      </p>
      confirmAttendance(title, msg, () => {
        void executeSave(students,request);
      });
    }
  }
  async function executeSave(students:DocumentFields[],request:number){
    if(request!==model.request || model.saving || !model.active || user.role==='STUDENT' || model.invalidSubjectError || model.subjectLoadError || !model.selectedSubjectId)return
    const currentUser=authService.getCurrentUser()
    if(!currentUser || currentUser.uid!==user.uid)return
    model.saving=true
    refresh()
    const records = students.map(s => ({ studentId: s.id, status: model.studentState[s.id] || 'PRESENT' }));

    try{
      await attendanceService.saveAttendance(model.selectedClassId,model.selectedSubjectId,model.selectedDate,currentUser.uid,records,currentUser)
      if(request!==model.request)return
      UIService.showToast('Attendance updated successfully.','success')
      model.mode=null
      void fetchData()
    }catch(error){
      if(model.active)UIService.showToast(error instanceof Error?error.message:String(error),'danger')
    }finally{
      model.saving=false
      if(model.active)refresh()
    }
  }
    if (model.loading) {
      return (<><div className="page-header">
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Mark Attendance</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>Loading attendance session...</p>
        </div>
        <div className="glass-panel" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
        </div></>);
    }

    if (model.subjectLoadError) {
      return denied(model.subjectLoadError);
    }
    if (model.invalidSubjectError) {
      return denied(model.invalidSubjectError);
    }

    let classes = model._classes.length ? model._classes : classService.getClasses();
    let subjects = model._subjects.length ? model._subjects : subjectService.getSubjects();
    if (!subjects.length && !model.explicitSubjectRequested) {
      return denied("No subjects are currently available for attendance.");
    }

    if (AuthorizationService.isAcademicStaff(user)) {
      if (window.MasterTimetableService) {
        if (!model.hasAccess && model.selectedClassId && model.selectedSubjectId) {
          return denied("You are not assigned to take attendance for this specific class, subject, and date.");
        } else if (!model.selectedClassId) {
          return denied("Please select a session from your Dashboard.");
        }
        classes = classes.filter(c => c.id === model.selectedClassId);
        subjects = subjects.filter(s => s.id === model.selectedSubjectId);
      } else {
        const authorizedClassIds=model.authorizedClasses
        const authorizedSubjectIds=model.authorizedSubjects
        classes = classes.filter(c => authorizedClassIds.includes(c.id));
        subjects = subjects.filter(s => authorizedSubjectIds.includes(s.id));
        if (classes.length === 0 || subjects.length === 0) {
          return denied("You do not have any assigned classes or subjects to mark attendance.");
        }
      }
    }

    const students = model._students || [];

    let actionsBarHtml:React.ReactNode;
    if (model.mode === 'VIEW') {
      actionsBarHtml = (<><div className="attendance-actions-bar" style={{background: "#F8FAFC", borderColor: "#CBD5E1"}}>
          <div style={{display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-navy-dark)", fontWeight: "600"}}>
            <Icon name="lock" style={{color: "var(--color-text-muted)"}} /> {user.role === 'STUDENT' && !model.existingRecords.length ? 'Attendance Not Marked' : 'Attendance Already Marked'}
          </div>
          <div>
            {user.role !== 'STUDENT' ? (<><button className="btn-primary" data-action="MarkAttendanceView.editAttendance" onClick={() => { editAttendance() }}>
              <Icon name="edit" /> Edit Attendance
            </button></>) : ''}
          </div>
        </div></>);
    } else if (model.mode === 'EDIT') {
      actionsBarHtml = (<><div className="attendance-actions-bar" style={{background: "#FFFBEB", borderColor: "#FDE68A", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", padding: "1rem", borderRadius: "8px", marginBottom: "1rem"}}>
          <div className="toggle-switch-group" style={{display: "flex", gap: "0.75rem", alignItems: "center"}}>
            <span style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-navy-dark)"}}>Quick Actions:</span>
            <button className="btn-secondary" data-action="MarkAttendanceView.markAll" onClick={() => { markAll('PRESENT') }} style={{background: "white"}}>
              <Icon name="check" style={{color: "var(--color-success)", width: "16px"}} /> Mark All Present
            </button>
            <button className="btn-secondary" data-action="MarkAttendanceView.markAll" onClick={() => { markAll('ABSENT') }} style={{background: "white"}}>
              <Icon name="x" style={{color: "var(--color-danger)", width: "16px"}} /> Mark All Absent
            </button>
          </div>
          <div style={{display: "flex", gap: "0.75rem"}}>
            <button className="btn-secondary" data-action="MarkAttendanceView.cancelEdit" onClick={() => { cancelEdit() }} style={{background: "white"}}>
              Cancel
            </button>
            <button className="btn-primary" disabled={model.saving} data-action="MarkAttendanceView.promptSave" onClick={() => { promptSave() }}>{model.saving ? <><Icon name="loader" className="spin" /> Saving Attendance...</> : <><Icon name="save" style={{width: "16px"}} /> Update Attendance</>}</button>
          </div>
        </div></>);
    } else {
      // MARK mode
      actionsBarHtml = (<><div className="attendance-actions-bar" style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", padding: "1rem", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "8px", marginBottom: "1rem"}}>
          <div className="toggle-switch-group" style={{display: "flex", gap: "0.75rem", alignItems: "center"}}>
            <span style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-navy-dark)"}}>Quick Actions:</span>
            <button className="btn-secondary" data-action="MarkAttendanceView.markAll" onClick={() => { markAll('PRESENT') }} style={{background: "white"}}>
              <Icon name="check" style={{color: "var(--color-success)", width: "16px"}} /> Mark All Present
            </button>
            <button className="btn-secondary" data-action="MarkAttendanceView.markAll" onClick={() => { markAll('ABSENT') }} style={{background: "white"}}>
              <Icon name="x" style={{color: "var(--color-danger)", width: "16px"}} /> Mark All Absent
            </button>
          </div>
          <div>
            <button className="btn-primary" disabled={model.saving} data-action="MarkAttendanceView.promptSave" onClick={() => { promptSave() }}>{model.saving ? <><Icon name="loader" className="spin" /> Saving Attendance...</> : <><Icon name="save" style={{width: "16px"}} /> Save Attendance Record</>}</button>
          </div>
        </div></>);
    }

    const formattedDate = new Date(model.selectedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    return (<><div className="page-header">
        <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>Mark Attendance</h1>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
          Select class, subject, and session date to {user.role === 'STUDENT' ? 'view your attendance' : 'record or modify student attendance'}. {AuthorizationService.isAcademicStaff(user) ? (<><strong style={{color: "var(--color-primary)"}}>(Scoped to assigned classes)</strong></>) : ''}
        </p>
      </div>

      
      <div className="mark-attendance-grid">
        <div className="glass-card attendance-select-card">
          <label><Icon name="layers" /> Select Class</label>{' '}
          {AuthorizationService.isAcademicStaff(user) ? (<><div style={{fontWeight: "700", color: "var(--color-navy-dark)", fontSize: "1.05rem", paddingTop: "0.25rem"}}>
               {classes.find(c => c.id === model.selectedClassId)?.name || 'Unknown Class'}
             </div>
             <input type="hidden" id="sel-att-class" value={model.selectedClassId} /></>) : (<><select id="sel-att-class" value={model.selectedClassId} className="form-select" style={{width: "100%", fontWeight: "600"}} data-action="MarkAttendanceView.onFilterChange" onChange={() => { onFilterChange() }} disabled={model.mode==='EDIT'}>
            {classes.map(c => (<option key={c.id} value={c.id}>{c.name} (Sem {c.semester})</option>))}
          </select></>)}
        </div>

        <div className="glass-card attendance-select-card">
          <label><Icon name="book-open" /> Select Subject</label>{' '}
          {AuthorizationService.isAcademicStaff(user) ? (<><div style={{fontWeight: "700", color: "var(--color-navy-dark)", fontSize: "1.05rem", paddingTop: "0.25rem"}}>
               {subjects.find(s => s.id === model.selectedSubjectId)?.name || 'Unknown Subject'}
             </div>
             <input type="hidden" id="sel-att-subject" value={model.selectedSubjectId} /></>) : (<><select id="sel-att-subject" value={model.selectedSubjectId} className="form-select" style={{width: "100%", fontWeight: "600"}} data-action="MarkAttendanceView.onFilterChange" onChange={() => { onFilterChange() }} disabled={model.mode==='EDIT'}>
            {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
          </select></>)}
        </div>

        <div className="glass-card attendance-select-card">
          <label><Icon name="calendar" /> Session Date</label>
          <div style={{fontWeight: "700", color: "var(--color-primary)", fontSize: "1.1rem", paddingTop: "0.25rem", display: "flex", alignItems: "center", justifyContent: "space-between"}}>
            <span id="display-att-date">{formattedDate}</span>
            {model.mode !== 'EDIT' && user.role !== 'FACULTY' ? (<><input type="date" id="sel-att-date" className="form-input" style={{width: "24px", height: "24px", padding: "0", border: "none", background: "transparent", opacity: "0", position: "absolute", right: "1rem", cursor: "pointer"}} value={model.selectedDate} data-action="MarkAttendanceView.onFilterChange" onChange={() => { onFilterChange() }} /> <Icon name="edit-3" style={{cursor: "pointer", color: "var(--color-text-muted)", width: "16px", height: "16px"}} /></>) : ''}
          </div>
          {(model.mode === 'EDIT' || AuthorizationService.isAcademicStaff(user)) ? (<><input type="hidden" id="sel-att-date" value={model.selectedDate} /></>) : ''}
        </div>
      </div>

      
      {actionsBarHtml}

      
      <div className="table-container">
        <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
          <thead>
            <tr >
              <th>#</th>
              <th>Roll Number</th>
              <th>Student Name</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (<><tr>
                <td colSpan={4} style={{textAlign: "center"}}>
                  <Icon name="user-x" style={{fontSize: "2rem", color: "var(--color-text-light)"}} />
                  <p style={{marginTop: "0.5rem", color: "var(--color-text-muted)"}}>{user.role === 'STUDENT' ? 'No attendance record for this session.' : 'No students enrolled in this class section.'}</p>
                </td>
              </tr></>) : students.map((stu, idx) => (<tr key={stu.id} >
                <td>{idx + 1}</td>
                <td><strong>{stu.registrationNumber || stu.rollNumber}</strong></td>
                <td>
                  <div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{stu.name}</div>
                  <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)"}}>{stu.email}</div>
                </td>
                <td id={`status-cell-${stu.id}`}>
                  {model.mode === 'VIEW' ? (<><span className={`status-badge ${model.studentState[stu.id] === 'PRESENT' ? 'present' : (model.studentState[stu.id] === 'ABSENT' ? 'absent' : 'not-marked')}`}>
                      {model.studentState[stu.id] === 'NOT_MARKED' ? 'NOT MARKED' : model.studentState[stu.id]}
                    </span></>) : (<><div className="switch-control" id={`switch-${stu.id}`}>
                      <button className={`switch-btn present ${model.studentState[stu.id] === 'PRESENT' ? 'active' : ''}`} data-action="MarkAttendanceView.setStatus" onClick={() => { setStatus(stu.id, 'PRESENT') }}>PRESENT</button>{' '}
                      <button className={`switch-btn absent ${model.studentState[stu.id] === 'ABSENT' ? 'active' : ''}`} data-action="MarkAttendanceView.setStatus" onClick={() => { setStatus(stu.id, 'ABSENT') }}>ABSENT</button>
                    </div>
                    {model.studentState[stu.id] === 'NOT_MARKED' ? (<><div id={`not-marked-warn-${stu.id}`} style={{fontSize: "0.75rem", color: "#EF4444", marginTop: "0.25rem", fontWeight: "600"}}><Icon name="alert-circle" style={{width: "12px", height: "12px", display: "inline-block", verticalAlign: "middle"}} /> Not Marked</div></>) : (<><div id={`not-marked-warn-${stu.id}`} style={{display: "none", fontSize: "0.75rem", color: "#EF4444", marginTop: "0.25rem", fontWeight: "600"}}><Icon name="alert-circle" style={{width: "12px", height: "12px", display: "inline-block", verticalAlign: "middle"}} /> Not Marked</div></>)}</>)}
                </td>
              </tr>))}
          </tbody>
        </table>
      </div></>);

}
