import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field, useCatalog } from './Catalog'

export function SubjectsView() {
  const model = useCatalog(async () => {
    const departments = await departmentService.getDepartmentsFromFirestore()
    return {departments,rows:await subjectService.getSubjectsFromFirestore()}
  },'Failed to load subjects.')
  const subjects = model.rows
  function openAddModal() {
    const depts = model.departments;
    const form = (<><form id="add-sub-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Subject Code *</label>
            <input type="text" id="m-sub-code" className="form-input" placeholder="e.g. CS205" required style={{fontFamily: "monospace"}} />
          </div>
          <div className="form-group">
            <label className="form-label">Subject Name *</label>
            <input type="text" id="m-sub-name" className="form-input" placeholder="e.g. Operating Systems" required />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select id="m-sub-dept" defaultValue="" className="form-select">
              <option value="" disabled>Select Department ▼</option>
              {depts.map(d => (<option key={d.id} value={d.name}>{d.name} ({d.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Semester *</label>
            <select id="m-sub-sem" defaultValue="" className="form-select">
              <option value="" disabled>Select Semester ▼</option>
              {[1,2,3,4,5,6,7,8].map(s => (<option key={s} value={s}>{s}</option>))}
            </select>
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Subject Type *</label>
            <select id="m-sub-type" className="form-select">
              <option value="Core">Core</option>
              <option value="Elective">Elective</option>
              <option value="Lab">Lab / Practical</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Credits *</label>
            <input type="number" id="m-sub-credits" className="form-input" defaultValue="4" min="1" max="6" required />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Status</label>
          <select id="m-sub-status" className="form-select">
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </form></>);

    openReactModal("Add Subject", form, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Subject", className: "btn-primary", onClick: () => saveSub() }
    ]);
  }

  async function saveSub() {
    if (!model.active) return
    const data = {
      code: field('m-sub-code'),
      name: field('m-sub-name'),
      department: field('m-sub-dept'),
      semester: Number(field('m-sub-sem')),
      credits: Number(field('m-sub-credits')),
      status: field('m-sub-status')
    };

    try {
      await subjectService.addSubject(data);
      if (!model.active) return
      UIService.closeModal();
      UIService.showToast("Subject added successfully.", "success");

      await model.afterRender();
    } catch (err) {
      if (!model.active) return
      UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
    }
  }

  function deleteSub(id:string) {
    UIService.showConfirm("Delete Subject?", "Remove this subject record?", async () => {
      if (!model.active) return
      try {
        await subjectService.deleteSubject(id);
      if (!model.active) return
        UIService.showToast("Subject deleted.", "success");
        await model.afterRender();
      } catch (err) {
      if (!model.active) return
        UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
      }
    });
  }

  return (<><div className="page-header">
        <h1>Subject Management</h1>
        <p>Manage course codes, subject names, semesters, and academic credits.</p>
      </div>

      <div className="toolbar">
        <div></div>
        <div>
          <button className="btn-primary" data-action="SubjectsView.openAddModal" onClick={() => { openAddModal() }}>
            <Icon name="book-plus" /> Add Subject
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Subject Code</th>
              <th>Subject Name</th>
              <th>Department</th>
              <th>Semester</th>
              <th>Credits</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {model._isLoading ? (<><tr><td colSpan={7} style={{textAlign: "center"}}><Icon name="loader" className="spin" /> Loading...</td></tr></>) : ''}
            {(!model._isLoading && subjects.length === 0) ? (<><tr><td colSpan={7} style={{textAlign: "center"}}>No subjects found.</td></tr></>) : ''}
            {subjects.map(s => (<tr key={s.id}>
                <td><strong>{s.code}</strong></td>
                <td><div style={{fontWeight: "600", color: "var(--color-navy-dark)"}}>{s.name}</div></td>
                <td>{s.department}</td>
                <td>Sem {s.semester}</td>
                <td>{String(s.credits)} Credits</td>
                <td><span className={`status-badge ${s.status === 'ACTIVE' ? 'present' : 'absent'}`}>{s.status}</span></td>
                <td>
                  <button type="button" className="btn-icon danger" aria-label="Delete subject" data-action="SubjectsView.deleteSub" onClick={() => { deleteSub(s.id) }} title="Delete"><Icon name="trash-2" aria-hidden="true" /></button>
                </td>
              </tr>))}
          </tbody>
        </table>
      </div></>);
}

