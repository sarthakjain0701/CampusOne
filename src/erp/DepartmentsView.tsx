import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field, useCatalog } from './Catalog'

export function DepartmentsView() {
  const model = useCatalog(async () => {
    const departments = await departmentService.getDepartmentsFromFirestore()
    return {rows:departments}
  },'Failed to load departments.')
  const departments = model.rows
  function openAddModal() {
    const form = (<><form id="add-dept-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department Name *</label>
            <input type="text" id="m-dept-name" className="form-input" placeholder="e.g. Civil Engineering" required />
          </div>
          <div className="form-group">
            <label className="form-label">Department Code *</label>
            <input type="text" id="m-dept-code" className="form-input" placeholder="e.g. CE" required style={{fontFamily: "monospace"}} />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Head of Department (HOD)</label>
            <input type="text" id="m-dept-hod" className="form-input" placeholder="e.g. Dr. S. K. Jain" />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select id="m-dept-status" className="form-select">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </form></>);

    openReactModal("Add Department", form, [
      { text: "Cancel", className: "btn-secondary", onClick: () => UIService.closeModal() },
      { text: "Add Department", className: "btn-primary", onClick: () => saveDept() }
    ]);
  }

  async function saveDept() {
    if (!model.active) return
    const data = {
      name: field('m-dept-name'),
      code: field('m-dept-code'),
      hod: field('m-dept-hod'),
      status: field('m-dept-status')
    };

    try {
      await departmentService.addDepartment(data);
      if (!model.active) return
      UIService.closeModal();
      UIService.showToast("Department created successfully.", "success");

      await model.afterRender();
    } catch (err) {
      if (!model.active) return
      UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
    }
  }

  function deleteDept(id:string) {
    UIService.showConfirm("Delete Department?", "Delete this department record?", async () => {
      if (!model.active) return
      try {
        await departmentService.deleteDepartment(id);
      if (!model.active) return
        UIService.showToast("Department deleted.", "success");
        await model.afterRender();
      } catch (err) {
      if (!model.active) return
        UIService.showToast(err instanceof Error ? err.message : String(err), "danger");
      }
    });
  }

  return (<><div className="page-header">
        <div>
          <h1>Department Management</h1>
          <p>Configure academic departments under Poornima Group of College.</p>
        </div>
        <button className="btn-primary" data-action="DepartmentsView.openAddModal" onClick={() => { openAddModal() }}>
          <Icon name="folder-plus" /> Add Department
        </button>
      </div>

      <div className="stat-cards-grid" style={{gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", alignItems: "stretch"}}>
        {model._isLoading ? (<><div style={{textAlign: "center", gridColumn: "1/-1"}}><Icon name="loader" className="spin" /> Loading...</div></>) : ''}
        {(!model._isLoading && departments.length === 0) ? (<><div style={{textAlign: "center", gridColumn: "1/-1"}}>No departments found.</div></>) : ''}
        {departments.map(d => (<div key={d.id} className="stat-card-compact" style={{aspectRatio: "auto", padding: "1.5rem", textAlign: "left", alignItems: "flex-start", justifyContent: "flex-start"}}>
            <div style={{display: "flex", justifyContent: "space-between", width: "100%", marginBottom: "1rem"}}>
              <span className="status-badge active" style={{fontFamily: "monospace"}}>CODE: {d.code}</span>
              <span className={`status-badge ${d.status === 'ACTIVE' ? 'present' : 'absent'}`}>{d.status}</span>
            </div>
            <h3 style={{fontSize: "1.15rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.5rem", width: "100%"}}>{d.name}</h3>
            <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginBottom: "1.5rem", width: "100%"}}>HOD: <strong>{String(d.hod)}</strong></p>
            <div style={{display: "flex", justifyContent: "flex-end", width: "100%", gap: "0.5rem", marginTop: "auto"}}>
              <button type="button" className="btn-icon danger" aria-label="Delete department" data-action="DepartmentsView.deleteDept" onClick={() => { deleteDept(d.id) }} title="Delete"><Icon name="trash-2" aria-hidden="true" /></button>
            </div>
          </div>))}
      </div></>);
}

