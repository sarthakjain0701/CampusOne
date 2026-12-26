import {Fragment} from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { usePage, input, message } from './usePage'

import type { PageActions } from './usePage'
function createPage({refresh}:PageActions) {
  return {searchQuery: '',
  activeCategory: 'ALL',
  loading: true,
  error: null as string|null,
  allResources: [] as DocumentFields[],
  myResources: [] as DocumentFields[],
  subjects: [] as DocumentFields[], // Required for subjectId mapping (using existing subject list)
  initialized: false,
  _isFetching: false,

  categories: [
    { value: 'LAB MANUAL', label: 'Lab Manual' },
    { value: 'PRACTICAL GUIDE', label: 'Practical Guide' },
    { value: 'EXPERIMENT PROCEDURE', label: 'Experiment Procedure' },
    { value: 'EQUIPMENT MANUAL', label: 'Equipment Manual' },
    { value: 'EQUIPMENT USAGE GUIDE', label: 'Equipment Usage Guide' },
    { value: 'PROGRAMMING LAB MATERIAL', label: 'Programming Lab Material' },
    { value: 'LAB SYLLABUS', label: 'Lab Syllabus' },
    { value: 'LAB INSTRUCTIONS', label: 'Lab Instructions' },
    { value: 'SAFETY GUIDELINES', label: 'Safety Guidelines' },
    { value: 'REFERENCE MATERIAL', label: 'Reference Material' },
    { value: 'LAB VIDEO / TUTORIAL', label: 'Lab Video / Tutorial' },
    { value: 'LAB NOTICE', label: 'Lab Notice' },
    { value: 'IMPORTANT LAB DOCUMENT', label: 'Important Lab Document' },
    { value: 'USEFUL LAB RESOURCE', label: 'Useful Lab Resource' },
    { value: 'OTHER LAB MATERIAL', label: 'Other Lab Material' }
  ],

  content() {
    const user = authService.getCurrentUser();
    if (!user || user.role !== 'LAB_ASSISTANT') return (<><div>Access Denied</div></>);

    if (!this.initialized) {
      return (<><div style={{padding: "4rem 2rem", textAlign: "center"}}>
          <div className="spinner" style={{border: "4px solid #F1F5F9", borderTop: "4px solid var(--color-primary)", borderRadius: "50%", width: "40px", height: "40px", animation: "spin 1s linear infinite", margin: "0 auto"}}></div>
          <p style={{marginTop: "1.5rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Loading Lab Digital Learning...</p>
        </div></>);
    }

    if (this.error) {
      return (<><div style={{padding: "4rem 2rem", textAlign: "center", color: "var(--color-danger)"}}>
          <Icon name="alert-circle" style={{width: "48px", height: "48px", marginBottom: "1rem", color: "var(--color-danger)"}} />
          <p style={{fontWeight: "600"}}>{this.error}</p>
          <button className="btn-primary" style={{marginTop: "1rem"}} data-action="DigitalLearningLabAssistantView.fetchData" onClick={() => { this.fetchData() }}>Try Again</button>
        </div></>);
    }

    const totalMaterials = this.myResources.length;
    const labManuals = this.myResources.filter(r => r.resourceType === 'LAB MANUAL').length;
    const practicalGuides = this.myResources.filter(r => r.resourceType === 'PRACTICAL GUIDE').length;
    const equipmentGuides = this.myResources.filter(r => r.resourceType === 'EQUIPMENT USAGE GUIDE' || r.resourceType === 'EQUIPMENT MANUAL').length;

    // Sort by uploadedAt descending

    // Filter resources
    let filteredList = this.myResources;
    if (this.activeCategory !== 'ALL') {
      filteredList = filteredList.filter(r => r.resourceType === this.activeCategory);
    }
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      filteredList = filteredList.filter(r =>
        r.title.toLowerCase().includes(q) ||
        r.resourceType.toLowerCase().includes(q) ||
        (r.laboratoryName && r.laboratoryName.toLowerCase().includes(q))
      );
    }

    return (<><div className="page-header" style={{marginBottom: "2rem", display: "flex", justifyContent: "space-between", alignItems: "flex-end"}}>
        <div>
          <h1 style={{fontSize: "1.85rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>POORNIMA GROUP OF COLLEGE - Lab Digital Learning</h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "1rem"}}>Upload and manage laboratory study material, practical guides and lab resources.</p>
        </div>
        <div>
          <button className="btn-primary" data-action="DigitalLearningLabAssistantView.openUploadModal" onClick={() => { this.openUploadModal() }} style={{display: "flex", alignItems: "center", gap: "0.5rem", background: "var(--poornima-blue)"}}>
            <Icon name="upload" style={{width: "18px", height: "18px"}} />
            Upload Lab Material
          </button>
        </div>
      </div>


      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.5rem", marginBottom: "2rem"}}>
        <div className="stat-card" style={{background: "white", borderRadius: "12px", padding: "1.5rem", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", display: "flex", alignItems: "center", gap: "1.25rem", border: "1px solid var(--color-border-light)"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "12px", background: "rgba(14, 165, 233, 0.1)", color: "#0EA5E9", display: "flex", alignItems: "center", justifyContent: "center"}}>
            <Icon name="book-open" style={{width: "24px", height: "24px"}} />
          </div>
          <div>
            <div style={{fontSize: "1.5rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>{totalMaterials}</div>
            <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Total Materials</div>
          </div>
        </div>

        <div className="stat-card" style={{background: "white", borderRadius: "12px", padding: "1.5rem", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", display: "flex", alignItems: "center", gap: "1.25rem", border: "1px solid var(--color-border-light)"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "12px", background: "rgba(16, 185, 129, 0.1)", color: "#10B981", display: "flex", alignItems: "center", justifyContent: "center"}}>
            <Icon name="file-text" style={{width: "24px", height: "24px"}} />
          </div>
          <div>
            <div style={{fontSize: "1.5rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>{labManuals}</div>
            <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Lab Manuals</div>
          </div>
        </div>

        <div className="stat-card" style={{background: "white", borderRadius: "12px", padding: "1.5rem", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", display: "flex", alignItems: "center", gap: "1.25rem", border: "1px solid var(--color-border-light)"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "12px", background: "rgba(245, 158, 11, 0.1)", color: "#F59E0B", display: "flex", alignItems: "center", justifyContent: "center"}}>
            <Icon name="clipboard-list" style={{width: "24px", height: "24px"}} />
          </div>
          <div>
            <div style={{fontSize: "1.5rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>{practicalGuides}</div>
            <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Practical Guides</div>
          </div>
        </div>

        <div className="stat-card" style={{background: "white", borderRadius: "12px", padding: "1.5rem", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", display: "flex", alignItems: "center", gap: "1.25rem", border: "1px solid var(--color-border-light)"}}>
          <div style={{width: "48px", height: "48px", borderRadius: "12px", background: "rgba(139, 92, 246, 0.1)", color: "#8B5CF6", display: "flex", alignItems: "center", justifyContent: "center"}}>
            <Icon name="monitor" style={{width: "24px", height: "24px"}} />
          </div>
          <div>
            <div style={{fontSize: "1.5rem", fontWeight: "800", color: "var(--color-navy-dark)"}}>{equipmentGuides}</div>
            <div style={{fontSize: "0.85rem", fontWeight: "600", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Equipment Guides</div>
          </div>
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.5rem"}}>
        <div style={{display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center"}}>
          <div className="search-box" style={{flex: "1", minWidth: "240px", position: "relative"}}>
            <Icon name="search" style={{position: "absolute", left: "1rem", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-light)", width: "18px", height: "18px"}} />
            <input type="text" className="form-control" style={{paddingLeft: "2.75rem"}} placeholder="Search materials..." value={this.searchQuery} onChange={event => { this.handleSearch(event.currentTarget.value) }} />
          </div>
          <select className="form-control" style={{width: "auto", minWidth: "200px"}} value={this.activeCategory} onChange={event => { this.filterCategory(event.currentTarget.value) }}>
            <option value="ALL">All Categories</option>
            {this.categories.map(c => (<Fragment key={c.value}><option value={c.value} >{c.label}</option></Fragment>))}
          </select>
          <button className="btn-secondary" data-action="DigitalLearningLabAssistantView.filterCategory" onClick={() => { this.filterCategory('ALL'); this.handleSearch(''); }} style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
            <Icon name="x" style={{width: "16px", height: "16px"}} /> Clear Filters
          </button>
        </div>
      </div>


      <div className="card" style={{padding: "0", overflow: "hidden"}}>
        {filteredList.length === 0 ? (<><div style={{padding: "4rem 2rem", textAlign: "center", color: "var(--color-text-muted)"}}>
            <div style={{width: "64px", height: "64px", borderRadius: "50%", background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto", color: "#94A3B8"}}>
              <Icon name="folder-open" style={{width: "32px", height: "32px"}} />
            </div>
            <p style={{fontSize: "1.1rem", fontWeight: "600", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>No Lab Materials Found</p>
            <p style={{margin: "0", fontSize: "0.95rem"}}>You haven't uploaded any materials matching your criteria yet.</p>
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr style={{background: "#F8FAFC", borderBottom: "2px solid #E2E8F0"}}>
                  <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Material</th>
                  <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Category & Lab</th>
                  <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Semester</th>
                  <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Upload Date</th>
                  <th style={{padding: "1rem", textAlign: "left", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Status</th>
                  <th style={{padding: "1rem", textAlign: "right", fontSize: "0.75rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map(res => (<Fragment key={res.id}><tr style={{borderBottom: "1px solid var(--color-border-light)", transition: "background 0.2s"}} onMouseOver={event => { event.currentTarget.style.background='#F8FAFC' }} onMouseOut={event => { event.currentTarget.style.background='transparent' }}>
                    <td style={{padding: "1rem"}}>
                      <div style={{fontSize: "0.95rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>{res.title}</div>
                      <div style={{fontSize: "0.75rem", color: "var(--color-text-light)", maxWidth: "250px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"}}>{res.description || 'No description'}</div>
                    </td>
                    <td style={{padding: "1rem"}}>
                      <span style={{display: "inline-block", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.7rem", fontWeight: "700", background: "#EEF2FF", color: "#4F46E5", border: "1px solid #C7D2FE", marginBottom: "0.25rem"}}>
                        {res.resourceType}
                      </span>
                      <div style={{fontSize: "0.8rem", fontWeight: "600", color: "var(--color-text-muted)"}}>{res.laboratoryName || 'N/A'} ({res.department || '-'})</div>
                    </td>
                    <td style={{padding: "1rem", fontSize: "0.85rem", fontWeight: "600", color: "var(--color-text-regular)"}}>Sem {res.semester || '-'}</td>
                    <td style={{padding: "1rem", fontSize: "0.85rem", color: "var(--color-text-muted)"}}>{new Date(res.uploadedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td style={{padding: "1rem"}}>
                      <span style={{display: "inline-block", padding: "0.25rem 0.75rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: "700", ...(res.status==='ACTIVE'?{background:'#DCFCE7',color:'#16A34A',border:'1px solid #BBF7D0'}:{background:'#F1F5F9',color:'#64748B',border:'1px solid #E2E8F0'})}}>
                        {res.status || 'ACTIVE'}
                      </span>
                    </td>
                    <td style={{padding: "1rem", textAlign: "right"}}>
                      <div style={{display: "flex", gap: "0.5rem", justifyContent: "flex-end"}}>
                        <button className="btn-secondary btn-sm" data-action="DigitalLearningLabAssistantView.openEditModal" onClick={() => { this.openEditModal(res.id) }} style={{padding: "0.4rem 0.6rem"}} title="Edit">
                          <Icon name="edit-2" style={{width: "14px", height: "14px"}} />
                        </button>
                        <button className="btn-secondary btn-sm" data-action="DigitalLearningLabAssistantView.deleteResource" onClick={() => { this.deleteResource(res.id) }} style={{padding: "0.4rem 0.6rem", color: "#EF4444", borderColor: "#FECACA", background: "#FEF2F2"}} title="Delete">
                          <Icon name="trash-2" style={{width: "14px", height: "14px"}} />
                        </button>
                      </div>
                    </td>
                  </tr></Fragment>))}
              </tbody>
            </table>
          </div></>)}
      </div></>);
  },

  handleSearch(val:string) {
    this.searchQuery = val;
    refresh();
  },

  filterCategory(val:string) {
    this.activeCategory = val;
    refresh();
  },

  openUploadModal() {
    // Requires subjects to populate Subject/Lab dropdown if any
    const modalHtml = (<><form id="lab-upload-form" onSubmit={event => { event.preventDefault(); }}>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Material Title <span style={{color: "red"}}>*</span></label>
            <input type="text" id="ul-title" className="form-control" required placeholder="e.g. C++ Lab Manual V2" />
          </div>
          <div className="form-group">
            <label className="form-label">Category <span style={{color: "red"}}>*</span></label>
            <select id="ul-category" className="form-control" required>
              {this.categories.map(c => (<Fragment key={c.value}><option value={c.value}>{c.label}</option></Fragment>))}
            </select>
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Laboratory Room <span style={{color: "red"}}>*</span></label>
            <input type="text" id="ul-lab" className="form-control" required placeholder="e.g. CS Lab 3" />
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <select id="ul-dept" className="form-control">
              <option value="CSE">CSE</option>
              <option value="ECE">ECE</option>
              <option value="ME">ME</option>
              <option value="EE">EE</option>
              <option value="CE">CE</option>
              <option value="IT">IT</option>
              <option value="AI&DS">AI & DS</option>
            </select>
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Semester</label>
            <select id="ul-sem" className="form-control">
              <option value="1">Semester 1</option>
              <option value="2">Semester 2</option>
              <option value="3">Semester 3</option>
              <option value="4">Semester 4</option>
              <option value="5">Semester 5</option>
              <option value="6">Semester 6</option>
              <option value="7">Semester 7</option>
              <option value="8">Semester 8</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Mapped Subject/Lab <span style={{color: "red"}}>*</span></label>
            <select id="ul-subject" className="form-control" required>
              {this.subjects.length > 0 ? this.subjects.map(s => (<Fragment key={s.id}><option value={s.id}>{s.name} ({s.code})</option></Fragment>)) : (<><option value="GENERIC_LAB">General Lab Requirement</option></>)}
            </select>
          </div>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Description</label>
          <textarea id="ul-desc" className="form-control" rows={3} placeholder="Additional details, instructions, or prerequisites..."></textarea>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Upload File / Resource Link <span style={{color: "red"}}>*</span></label>
          <input type="file" id="ul-file" className="form-control" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.mp4,.png,.jpg,.zip" />
          <small style={{color: "var(--color-text-muted)", fontSize: "0.75rem"}}>Max size: 25MB (Using existing mock upload handling for files)</small>
        </div>
      </form></>);

    openReactModal(
      "UPLOAD LAB MATERIAL",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Upload Material',
          className: 'btn-primary',
          onClick: async () => {
            const title = input('ul-title').value;
            const category = input('ul-category').value;
            const lab = input('ul-lab').value;
            const dept = input('ul-dept').value;
            const sem = input('ul-sem').value;
            const subjectId = input('ul-subject').value;
            const desc = input('ul-desc').value;
            const fileInput = document.querySelector<HTMLInputElement>('#ul-file');

            if (!title || !category || !lab || !subjectId) {
              UIService.showToast("Please fill all required fields.", "error");
              return;
            }

            const fileName = fileInput?.files && fileInput.files[0] ? fileInput.files[0].name : `${title.replace(/\s+/g, '_')}.pdf`;
            const user = authService.getCurrentUser();
            if(!user)return;

            try {
              const newResource = await LearningResourceService.createResource({
                title: title,
                subjectId: subjectId,
                facultyId: user.uid || user.id, // Stored as facultyId but actually Lab Assistant UID
                resourceType: category,
                description: desc,
                fileName: fileName,
                semester: sem,
                department: dept,
                laboratoryName: lab
              });

              if (newResource) {
                // Trigger notification reusing existing service
                if (typeof notificationService !== 'undefined') {
                  // Preserve the lab uploader’s positional call, including the existing
                  // mismatch with the service's single-object contract.
                  Reflect.apply(notificationService.createNotification,notificationService,[
                    'SYSTEM_WIDE',
                    'New Lab Material Available',
                    `New ${category} for ${lab} has been uploaded: ${title}.`,
                    'MEDIUM',
                    'digital-learning'
                  ]);
                }

                UIService.showToast("Lab material uploaded successfully!", "success");
                UIService.closeModal();
                this.loading = true;
                this.fetchData();
              }
            } catch (err) {
              UIService.showToast(message(err) || "Failed to upload material", "error");
            }
          }
        }
      ]
    );
  },

  openEditModal(id:string) {
    const res = this.myResources.find(r => r.id === id);
    if (!res) return;

    const modalHtml = (<><form id="lab-edit-form" onSubmit={event => { event.preventDefault(); }}>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Material Title <span style={{color: "red"}}>*</span></label>
            <input type="text" id="edit-ul-title" className="form-control" required defaultValue={res.title} />
          </div>
          <div className="form-group">
            <label className="form-label">Category <span style={{color: "red"}}>*</span></label>
            <select defaultValue={res.resourceType} id="edit-ul-category" className="form-control" required>
              {this.categories.map(c => (<Fragment key={c.value}><option value={c.value} >{c.label}</option></Fragment>))}
            </select>
          </div>
        </div>

        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem"}}>
          <div className="form-group">
            <label className="form-label">Laboratory Room <span style={{color: "red"}}>*</span></label>
            <input type="text" id="edit-ul-lab" className="form-control" required defaultValue={res.laboratoryName || ''} />
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <select defaultValue={res.department} id="edit-ul-dept" className="form-control">
              {['CSE', 'ECE', 'ME', 'EE', 'CE', 'IT', 'AI&DS'].map(d => (<Fragment key={d}><option value={d} >{d}</option></Fragment>))}
            </select>
          </div>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Status</label>
          <select defaultValue={res.status} id="edit-ul-status" className="form-control">
            <option value="ACTIVE" >Active</option>
            <option value="INACTIVE" >Inactive</option>
          </select>
        </div>

        <div className="form-group" style={{marginBottom: "1rem"}}>
          <label className="form-label">Description</label>
          <textarea id="edit-ul-desc" className="form-control" rows={3} defaultValue={res.description || ''} />
        </div>
      </form></>);

    openReactModal(
      "EDIT LAB MATERIAL",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: async () => {
            const title = input('edit-ul-title').value;
            const category = input('edit-ul-category').value;
            const lab = input('edit-ul-lab').value;
            const dept = input('edit-ul-dept').value;
            const desc = input('edit-ul-desc').value;
            const status = input('edit-ul-status').value;

            if (!title || !category || !lab) {
              UIService.showToast("Please fill all required fields.", "error");
              return;
            }

            try {
              await LearningResourceService.updateResource(id, {
                title: title,
                resourceType: category,
                description: desc,
                laboratoryName: lab,
                department: dept,
                status: status
              });

              UIService.showToast("Lab material updated successfully!", "success");
              UIService.closeModal();
              this.loading = true;
              this.fetchData();
            } catch (err) {
              UIService.showToast(message(err) || "Failed to update material", "error");
            }
          }
        }
      ]
    );
  },

  deleteResource(id:string) {
    UIService.showConfirm("Delete Lab Material", "Are you sure you want to delete this material? This action cannot be undone.", async () => {
      try {
        await LearningResourceService.deleteResource(id);
        UIService.showToast("Lab material deleted successfully.", "success");
        this.loading = true;
        this.fetchData();
      } catch (err) {
        UIService.showToast("Failed to delete material.", "error");
      }
    });
  },

  async fetchData() {
    if (this._isFetching) return;
    this._isFetching = true;
    this.loading = true;
    this.error = null;

    if (this.initialized) refresh();

    try {
      const user = authService.getCurrentUser();
      if(!user)return;

      // Load global subjects to populate dropdowns
      if (typeof subjectService !== 'undefined') {
        this.subjects = subjectService.getSubjectsFromFirestore ? await subjectService.getSubjectsFromFirestore() : (subjectService.getSubjects ? subjectService.getSubjects() : []);
      }

      // We use the existing learningResources collection
      // Find resources uploaded by this specific Lab Assistant
      if (window.FirebaseService && window.FirebaseService.db) {
        const snap = await window.FirebaseService.db.collection('learningResources')
          .where('facultyId', '==', user.uid || user.id)
          .get();
        this.myResources = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } else {
        // Fallback or memory-based
        const allRes = await LearningResourceService.getAllResources();
        this.myResources = allRes.filter(r => r.facultyId === (user.uid || user.id));
      }

      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      refresh();


    } catch (e) {
      console.error("DigitalLearningLabAssistantView fetchData Error:", e);
      this.error = "Unable to load lab learning resources. Please check your connection and try again.";
      this.loading = false;
      this.initialized = true;
      this._isFetching = false;
      refresh();
    }
  },

  enter() {
    if (!this.initialized && !this._isFetching && !this.error) {
      this.fetchData();
    }

  }

  }
}

export function DigitalLearningLabAssistantView() {
  const {model, portal}=usePage(createPage)
  return <>{model.content()}{portal}</>
}
