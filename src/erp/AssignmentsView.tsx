import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { field } from './Catalog'

async function loadAssignments() {
  const faculty = facultyService.getFaculty()
  const [subjects,classes,assignments] = await Promise.all([
    subjectService.getSubjectsFromFirestore(),
    classService.getClassesFromFirestore(),
    assignmentService.getAssignments()
  ])
  return {faculty,subjects,classes,assignments}
}

export function AssignmentsView() {
  const [data,setData] = useState<Awaited<ReturnType<typeof loadAssignments>>>()
  const [menu,setMenu] = useState<string>()
  const [revision,reload] = useState(0)
  const saving = useRef(false)
  const active = useRef(false)
  useEffect(()=>{
    let cancelled = false
    active.current = true
    queueMicrotask(async ()=>{
      if (cancelled) return
      try {
        const result = await loadAssignments()
        if (!cancelled) setData(result)
      } catch (error) {
        if (cancelled) return
        UIService.showToast(error instanceof Error && error.message || 'Failed to load assignments.','danger')
        setData(previous => previous ?? {faculty:facultyService.getFaculty(),subjects:[],classes:[],assignments:[]})
      }
    })
    return ()=>{cancelled = true; active.current = false}
  },[revision])
  async function save(operation:()=>Promise<unknown>, message:string) {
    if (saving.current || !active.current) return
    saving.current = true
    try {
      await operation()
      if (!active.current) return
      UIService.showToast(message,'success')
      setMenu(undefined)
      setData(undefined)
      reload(n=>n+1)
    } catch (error) {
      if (active.current) UIService.showToast(error instanceof Error ? error.message : String(error),'danger')
    } finally {
      saving.current = false
    }
  }
  function handleAssign(event:React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    void save(()=>assignmentService.addAssignment(field('asgn-fac-id'),field('asgn-sub-id'),field('asgn-cls-id'),field('asgn-ay')), 'Faculty assigned successfully.')
  }
  function deleteAssignment(id:string) {
    UIService.showConfirm('Remove Assignment?', 'Delete this faculty assignment?', ()=>
      save(()=>assignmentService.deleteAssignment(id),'Faculty assignment removed.'))
  }
  function toggleActionMenu(id:string,event:React.MouseEvent) {
    event.stopPropagation()
    setMenu(id)
  }

    if (!data) {
      return (<><div className="page-header">
          <h1>Faculty Assignment</h1>
          <p>Assign faculty members to teach subjects for specific classes and academic sessions.</p>
        </div>
        <div className="card" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading assignments...</p>
        </div></>);
    }

    const assignments = data.assignments;
    const faculty = data.faculty;
    const subjects = data.subjects;
    const classes = data.classes;

    return (<><div className="page-header">
        <h1>Faculty Assignment</h1>
        <p>Assign faculty members to teach subjects for specific classes and academic sessions.</p>
      </div>

      
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="link" /> Assign Faculty to Subject & Class</h3>
        </div>

        <form id="assign-faculty-form" data-action="AssignmentsView.handleAssign" onSubmit={event => { handleAssign(event) }}>
          <div className="mark-attendance-grid" style={{gridTemplateColumns: "repeat(4, 1fr)"}}>
            <div className="attendance-select-card">
              <label>Select Faculty</label>{' '}
              <select id="asgn-fac-id" className="form-select" style={{width: "100%"}} required>
                {faculty.map(f => (<option key={f.id} value={f.id}>{f.name} ({f.employeeId})</option>))}
              </select>
            </div>

            <div className="attendance-select-card">
              <label>Select Subject</label>{' '}
              <select id="asgn-sub-id" className="form-select" style={{width: "100%"}} required>
                {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
              </select>
            </div>

            <div className="attendance-select-card">
              <label>Select Class</label>{' '}
              <select id="asgn-cls-id" className="form-select" style={{width: "100%"}} required>
                {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
            </div>

            <div className="attendance-select-card">
              <label>Academic Year</label>{' '}
              <input type="text" id="asgn-ay" className="form-input" defaultValue="2026-27" style={{paddingLeft: "1rem"}} required />
            </div>
          </div>

          <div style={{display: "flex", justifyContent: "flex-end", marginTop: "1rem"}}>
            <button type="submit" className="btn-primary" style={{width: "auto"}}>
              <Icon name="plus-circle" /> Assign Faculty Member
            </button>
          </div>
        </form>
      </div>

      
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Icon name="layers" /> Existing Faculty Assignments</h3>
        </div>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Faculty Name</th>
                <th>Subject</th>
                <th>Class</th>
                <th>Academic Year</th>
                <th>Status</th>
                <th style={{width: "50px"}}></th>
              </tr>
            </thead>
            <tbody>
              {assignments.length === 0 ? (<><tr><td colSpan={6} style={{textAlign: "center"}}>No assignments configured yet.</td></tr></>) : assignments.map(a => {
                const fac = faculty.find(f => f.id === a.facultyId);
                const sub = subjects.find(s => s.id === a.subjectId);
                const cls = classes.find(c => c.id === a.classId);
                return (<tr key={a.id}>
                    <td>
                      <div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{fac ? fac.name : a.facultyId}</div>
                    </td>
                    <td>
                      <div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{sub ? sub.name : a.subjectId}</div>
                      <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)"}}>{sub ? sub.code : ''}</div>
                    </td>
                    <td><span className="status-badge active">{cls ? cls.name : a.classId}</span></td>
                    <td>{a.academicYear}</td>
                    <td><span className="status-badge present">{a.status}</span></td>
                    <td>
                      <div className="action-menu-container">
                        <button type="button" className="btn-icon" aria-label="More actions" title="More actions" data-action="AssignmentsView.toggleActionMenu" onClick={event => { toggleActionMenu(a.id, event) }}>
                          <Icon name="more-vertical" />
                        </button>
                        <div className={menu === a.id ? "action-menu-dropdown active" : "action-menu-dropdown"} id={`action-menu-${a.id}`}>
                          <button className="action-menu-item danger" data-action="AssignmentsView.deleteAssignment" onClick={() => { deleteAssignment(a.id) }}>
                            <Icon name="trash-2" style={{width: "16px"}} /> Delete
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
      </div></>);
}
