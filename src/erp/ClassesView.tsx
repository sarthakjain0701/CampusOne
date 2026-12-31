import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field, useCatalog } from './Catalog'

export function ClassesView() {
  const model = useCatalog(async () => {
    const departments = await departmentService.getDepartmentsFromFirestore()
    return {departments,rows:await classService.getClassesFromFirestore()}
  },'Failed to load classes.')
  const classes = model.rows
  function openAddModal() {
    const depts = model.departments;
    const form = (<><form id="add-cls-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select id="m-cls-dept" defaultValue="" className="form-select">
              <option value="" disabled>Select Department ▼</option>
              {depts.map(d => (<option key={d.id} value={d.name}>{d.name} ({d.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Academic Year *</label>
            <select id="m-cls-year" defaultValue={window.AcademicYear ? window.AcademicYear.resolve(null, '2026-27') : '2026-27'} className="form-select">
              <option value="2025-26">2025-26</option>
              <option value="2026-27">2026-27</option>
              {window.AcademicYear && window.AcademicYear.getConfigured() && !['2025-26', '2026-27'].includes(window.AcademicYear.getConfigured()!) && (
                <option value={window.AcademicYear.getConfigured()!}>{window.AcademicYear.getConfigured()!}</option>
              )}
            </select>
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Semester *</label>
            <select id="m-cls-sem" defaultValue="" className="form-select">
              <option value="" disabled>Select Semester ▼</option>
              {[1,2,3,4,5,6,7,8].map(s => (<option key={s} value={s}>{s}</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Section *</label>
            <select id="m-cls-sec" defaultValue="" className="form-select">
              <option value="" disabled>Select Section ▼</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
            </select>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Class Display Name * (Auto-generated or Custom)</label>
          <input type="text" id="m-cls-name" className="form-input" placeholder="e.g. CSE-A" required style={{fontFamily: "monospace"}} />
        </div>
      </form></>);

    openReactModal("Add Class/Section", form, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Class", className: "btn-primary", onClick: () => saveClass() }
    ]);
  }

  async function saveClass() {
    if (!model.active) return
    const data = {
      name: field('m-cls-name'),
      department: field('m-cls-dept'),
      semester: Number(field('m-cls-sem')),
      section: field('m-cls-sec'),
      academicYear: field('m-cls-year')
    };

    try {
      await classService.addClass(data);
      if (!model.active) return
      UIService.closeModal();
      UIService.showToast("Class section added successfully.", "success");

      await model.afterRender();
    } catch (err) {
      if (!model.active) return
      UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
    }
  }

  function deleteClass(id:string) {
    UIService.showConfirm("Delete Class?", "Remove this class record?", async () => {
      if (!model.active) return
      try {
        await classService.deleteClass(id);
      if (!model.active) return
        UIService.showToast("Class deleted.", "success");
        await model.afterRender();
      } catch (err) {
      if (!model.active) return
        UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
      }
    });
  }

  return (<><div className="page-header">
        <h1>Class Management</h1>
        <p>Manage student class sections, semester cohorts, and academic sessions.</p>
      </div>

      <div className="toolbar">
        <div></div>
        <div>
          <button className="btn-primary" data-action="ClassesView.openAddModal" onClick={() => { openAddModal() }}>
            <Icon name="folder-plus" /> Add New Class
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Class Name</th>
              <th>Department</th>
              <th>Semester</th>
              <th>Section</th>
              <th>Academic Year</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {model._isLoading ? (<><tr><td colSpan={7} style={{textAlign: "center"}}><Icon name="loader" className="spin" /> Loading...</td></tr></>) : ''}
            {(!model._isLoading && classes.length === 0) ? (<><tr><td colSpan={7} style={{textAlign: "center"}}>No classes found.</td></tr></>) : ''}
            {classes.map(c => (<tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td>{c.department}</td>
                <td>Semester {c.semester}</td>
                <td>Section {c.section}</td>
                <td>{String(c.academicYear)}</td>
                <td><span className={`status-badge ${c.status === 'ACTIVE' ? 'present' : 'absent'}`}>{c.status}</span></td>
                <td>
                  <button type="button" className="btn-icon danger" aria-label="Delete class" data-action="ClassesView.deleteClass" onClick={() => { deleteClass(c.id) }} title="Delete"><Icon name="trash-2" aria-hidden="true" /></button>
                </td>
              </tr>))}
          </tbody>
        </table>
      </div></>);
}

