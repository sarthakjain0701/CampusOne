import { useState, useReducer, useRef, useLayoutEffect } from 'react'
import { Icon } from '../ui/Icon'
import { openDialog } from '../ui/Overlays'

type ImportType = 'STUDENT' | 'FACULTY'
const display = (value:unknown)=>String(value ?? '')

export function openImport(type:ImportType, done:()=>void) {
  openDialog(type === 'STUDENT' ? 'Import Students (Excel / CSV)' : 'Import Faculty (Excel / CSV)', <BulkImportModal type={type} done={done} />)
}

function BulkImportModal({type,done}:{type:ImportType; done:()=>void}) {
  const [,refresh] = useReducer(n=>n+1,0)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const active = useRef(false)
  useLayoutEffect(()=>{active.current = true; return ()=>{active.current = false}},[])
  const [state] = useState(()=>({
      type, step:1, file:null as File|null, headers:[] as string[],
      rawRows:[] as DocumentFields[], columnMapping:{} as Record<string,string>,
      unmappedHeaders:[] as string[], records:[] as DocumentFields[],
      filterStatus:'ALL', searchQuery:'',
      provisioning:{completed:0,total:0,succeeded:0,failed:0,currentEmail:''},
      stats:{total:0,valid:0,invalid:0,duplicate:0,succeeded:0,failed:0}
  }))
  function template() {
    if (type === 'STUDENT') ExcelImportService.downloadStudentTemplate()
    else ExcelImportService.downloadFacultyTemplate()
  }
  function drag(event:React.DragEvent<HTMLDivElement>,over:boolean) {
    event.preventDefault()
    event.currentTarget.style.borderColor = over ? 'var(--color-primary)' : '#CBD5E1'
    event.currentTarget.style.background = over ? '#EFF6FF' : '#F8FAFC'
  }
  function upload() {
    return (<><div style={{textAlign: "center", padding: "0.75rem"}}>
        <p style={{marginBottom: "1.15rem", color: "var(--color-text-muted)", fontSize: "0.9rem"}}>
          Upload a student spreadsheet in <strong>.xlsx</strong>, <strong>.xls</strong>, or <strong>.csv</strong> format. Macros and formulas are never executed.
        </p>

        <div id="excel-drop-zone" onDragOver={event=>drag(event,true)} onDragLeave={event=>drag(event,false)}
          onDrop={event=>{ drag(event,false); if(event.dataTransfer.files.length) handleFileSelect(event.dataTransfer.files[0]) }} style={{border: "2px dashed #CBD5E1", borderRadius: "10px", padding: "2.25rem 1.5rem", background: "#F8FAFC", cursor: "pointer", marginBottom: "1.25rem"}} data-action="input.current?.click" onClick={() => { input.current?.click() }}>
          <Icon name="upload-cloud" style={{width: "44px", height: "44px", color: "var(--color-primary)", marginBottom: "0.75rem"}} />
          <h3 style={{margin: "0 0 0.4rem 0", fontSize: "1.05rem", color: "var(--color-navy-dark)"}}>Drag &amp; Drop Spreadsheet Here</h3>
          <p style={{margin: "0", fontSize: "0.86rem", color: "var(--color-text-muted)"}}>Supported: .xlsx, .xls, .csv (max 10 MB)</p>
          <input type="file" id="excel-file-input" ref={input} onChange={event=>{const file=event.target.files?.[0]; if(file) handleFileSelect(file)}} accept=".xlsx,.xls,.csv" style={{display: "none"}} />
        </div>

        {state.file ? (<><div style={{background: "#EFF6FF", border: "1px solid #BFDBFE", padding: "0.75rem 1rem", borderRadius: "8px", display: "inline-flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem"}}>
            <Icon name="file-spreadsheet" style={{color: "#2563EB"}} />
            <span style={{fontWeight: "600", color: "#1E40AF"}}>{display(state.file.name)}</span>
          </div></>) : ''}

        <div>
          <button type="button" className="btn-secondary" data-action="template" onClick={() => { template() }}>
            <Icon name="download" /> Download {state.type === 'STUDENT' ? '7-Category Student Template' : 'Faculty Template'}
          </button>
        </div>
      </div></>);
  }

  function _renderMappingStep() {
    const schema = BulkImportValidationService.STUDENT_FIELD_SCHEMA || [];
    const categories = ['Personal', 'Contact', 'Parent', 'Address', 'Academic', 'Admission'];
    const headers = state.headers || [];
    const mappedSet = new Set(Object.values(state.columnMapping).filter(Boolean));
    const additionalCols = headers.filter(h => !mappedSet.has(h));

    return (<><div style={{fontSize: "0.86rem"}}>
        <div style={{background: "#EFF6FF", border: "1px solid #BFDBFE", padding: "0.75rem 0.9rem", borderRadius: "8px", marginBottom: "0.9rem", color: "#1E3A8A"}}>
          <strong>{state.rawRows.length} rows detected.</strong> Map your spreadsheet columns below. Unmapped columns ({additionalCols.length}) will be preserved safely in <code>additionalInfo</code> (Category 7).
        </div>

        <div style={{maxHeight: "360px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.9rem", paddingRight: "4px"}}>
          {categories.map(cat => {
            const fields = schema.filter(f => f.category === cat);
            return (<div key={cat} style={{border: "1px solid #E2E8F0", borderRadius: "8px", padding: "0.75rem", background: "#FFF"}}>
                <div style={{fontWeight: "800", fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: "0.6px", color: "#1D4ED8", marginBottom: "0.5rem"}}>Category: {display(cat)} Information</div>
                <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.65rem"}}>
                  {fields.map(f => (<div key={f.key}>
                      <label className="form-label" style={{fontSize: "0.76rem", marginBottom: "2px"}}>
                        {display(f.label)} {f.required ? (<><span style={{color: "#DC2626"}}>*</span></>) : ''}
                      </label>
                      <select className="form-select" style={{fontSize: "0.8rem", padding: "0.35rem 0.5rem"}} defaultValue={state.columnMapping[f.key] || ""} onChange={event => { updateMapping(display(f.key), event.currentTarget.value) }}>
                        <option value="">-- Not Mapped --</option>
                        {headers.map((h,index) => (<option key={index} value={display(h)}>{display(h)}</option>))}
                      </select>
                    </div>))}
                </div>
              </div>);
          })}
        </div>
      </div></>);
  }

  function updateMapping(fieldKey:string, headerName:string) {
    state.columnMapping[fieldKey] = headerName || '';
  }

  function _renderPreviewStep() {
    let filteredRecords = state.records;
    if (state.filterStatus !== 'ALL') {
      filteredRecords = filteredRecords.filter(r => r.__importStatus === state.filterStatus);
    }

    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      filteredRecords = filteredRecords.filter(r =>
        String(r['Name'] || '').toLowerCase().includes(q) ||
        String(r['Roll No'] || '').toLowerCase().includes(q) ||
        String(r['Generated Email'] || '').toLowerCase().includes(q) ||
        String(r['Department'] || '').toLowerCase().includes(q)
      );
    }

    return (<><div style={{marginBottom: "0.85rem", display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", justifyContent: "space-between"}}>
        <div style={{display: "flex", gap: "0.65rem", flexWrap: "wrap"}}>
          <div style={{background: "#F1F5F9", padding: "0.45rem 0.85rem", borderRadius: "6px", textAlign: "center"}}>
            <div style={{fontSize: "1.15rem", fontWeight: "800"}}>{state.stats.total}</div>
            <div style={{fontSize: "0.7rem", fontWeight: "700", color: "#64748B"}}>TOTAL</div>
          </div>
          <div style={{background: "#DCFCE7", padding: "0.45rem 0.85rem", borderRadius: "6px", textAlign: "center"}}>
            <div style={{fontSize: "1.15rem", fontWeight: "800", color: "#166534"}}>{state.stats.valid}</div>
            <div style={{fontSize: "0.7rem", fontWeight: "700", color: "#166534"}}>VALID</div>
          </div>
          <div style={{background: "#FEF9C3", padding: "0.45rem 0.85rem", borderRadius: "6px", textAlign: "center"}}>
            <div style={{fontSize: "1.15rem", fontWeight: "800", color: "#854D0E"}}>{state.stats.duplicate}</div>
            <div style={{fontSize: "0.7rem", fontWeight: "700", color: "#854D0E"}}>DUPLICATES</div>
          </div>
          <div style={{background: "#FEE2E2", padding: "0.45rem 0.85rem", borderRadius: "6px", textAlign: "center"}}>
            <div style={{fontSize: "1.15rem", fontWeight: "800", color: "#991B1B"}}>{state.stats.invalid}</div>
            <div style={{fontSize: "0.7rem", fontWeight: "700", color: "#991B1B"}}>INVALID</div>
          </div>
        </div>

        <div style={{display: "flex", gap: "0.45rem", flexWrap: "wrap"}}>
          <button type="button" className="btn-secondary btn-sm" data-action="downloadErrors" onClick={() => { downloadErrors('csv') }} disabled={state.stats.invalid === 0 && state.stats.duplicate === 0}>
            <Icon name="download" /> Errors (.csv)
          </button>
          <button type="button" className="btn-secondary btn-sm" data-action="downloadErrors" onClick={() => { downloadErrors('xlsx') }} disabled={state.stats.invalid === 0 && state.stats.duplicate === 0}>
            <Icon name="download-cloud" /> Errors (.xlsx)
          </button>
        </div>
      </div>

      <div style={{background: "#FFFBEB", border: "1px solid #FEF3C7", color: "#92400E", padding: "0.65rem 0.85rem", borderRadius: "6px", marginBottom: "0.85rem", fontSize: "0.82rem"}}>
        <strong>Duplicate Policy:</strong> Existing students are automatically skipped and never overwritten. Valid rows create Auth accounts (with activation email) + split Firestore records.
      </div>

      <div style={{display: "flex", gap: "0.5rem", marginBottom: "0.85rem", alignItems: "center"}}>
        <input type="text" className="form-input" placeholder="Search preview..." style={{width: "220px", padding: "0.4rem 0.75rem", fontSize: "0.85rem"}} value={state.searchQuery} data-action="setSearch" onChange={event => { setSearch(event.currentTarget.value) }} />
        <select className="form-select" style={{padding: "0.4rem 0.75rem", fontSize: "0.85rem"}} value={state.filterStatus} onChange={event => { setFilter(event.currentTarget.value) }}>
          <option value="ALL">All Records</option>
          <option value="VALID">Valid Only</option>
          <option value="INVALID">Invalid Only</option>
          <option value="DUPLICATE">Duplicates Only</option>
        </select>
      </div>

      <div className="table-responsive" style={{maxHeight: "340px", overflowY: "auto", border: "1px solid var(--color-border)", borderRadius: "8px"}}>
        <table className="data-table">
          <thead style={{position: "sticky", top: "0", zIndex: "1"}}>
            <tr>
              <th style={{width: "55px"}}>Row</th>
              <th>Name</th>
              <th>{state.type === 'STUDENT' ? 'Roll No & Email' : 'Emp ID'}</th>
              <th>Department</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (<><tr><td colSpan={6} style={{textAlign: "center"}}>No records match your filter.</td></tr></>) : filteredRecords.map(r => {
              let statusBadge:React.ReactNode;
              if (r.__importStatus === 'VALID') statusBadge = (<><span style={{background: "#DCFCE7", color: "#166534", padding: "2px 6px", borderRadius: "4px", fontWeight: "700", fontSize: "0.72rem"}}>VALID</span></>);
              else if (r.__importStatus === 'DUPLICATE') statusBadge = (<><span style={{background: "#FEF9C3", color: "#854D0E", padding: "2px 6px", borderRadius: "4px", fontWeight: "700", fontSize: "0.72rem"}}>DUPLICATE</span></>);
              else statusBadge = (<><span style={{background: "#FEE2E2", color: "#991B1B", padding: "2px 6px", borderRadius: "4px", fontWeight: "700", fontSize: "0.72rem"}}>INVALID</span></>);

              return (<tr key={r.__originalRowIndex} style={{background:r.__importStatus !== 'VALID' ? '#FAFAFA' : undefined}}>
                  <td>{display(r.__originalRowIndex)}</td>
                  <td>{display(r['Name'] || '')}</td>
                  <td>
                    <code>{display(state.type === 'STUDENT' ? (r['Roll No'] || '') : (r['Employee ID'] || ''))}</code>
                    {r['Generated Email'] ? (<><div style={{fontSize: "0.72rem", color: "#475569"}}>{display(r['Generated Email'])}</div></>) : ''}
                  </td>
                  <td>{display(r['Department'] || '')}</td>
                  <td>{statusBadge}</td>
                  <td style={{fontSize: "0.8rem"}}>{display(r.__importError || 'Ready to provision')}</td>
                </tr>);
            })}
          </tbody>
        </table>
      </div></>);
  }

  function _renderProgressStep() {
    const p = state.provisioning;
    const pct = p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0;
    return (<><div style={{padding: "2rem 1rem", textAlign: "center"}}>
        <h3 style={{margin: "0 0 0.75rem", color: "var(--color-navy-dark)"}}>Provisioning Student Accounts...</h3>
        <div style={{maxWidth: "420px", margin: "0 auto 0.75rem"}}>
          <label htmlFor="bulk-import-progress" style={{display: "block", fontSize: "0.84rem", color: "#475569", marginBottom: "0.4rem"}}>
            {p.completed} of {p.total} processed ({pct}%)
          </label>
          <progress id="bulk-import-progress" max={Math.max(1, p.total)} value={p.completed} style={{width: "100%", height: "14px", accentColor: "#1D4ED8"}}></progress>
        </div>
        <div id="bulk-import-status" role="status" aria-live="polite" style={{fontSize: "0.85rem", color: "#475569"}}>
          {p.currentEmail ? `Provisioning ${display(p.currentEmail)}...` : 'Initializing batch provisioning...'}
          (Succeeded: {p.succeeded}, Failed: {p.failed})
        </div>
      </div></>);
  }

  function _renderSuccessStep() {
    const hasFailures = state.stats.invalid > 0 || state.stats.duplicate > 0 || state.stats.failed > 0;
    return (<><div style={{textAlign: "center", padding: "1.5rem 1rem"}}>
        <div style={{display: "inline-flex", alignItems: "center", justifyContent: "center", width: "60px", height: "60px", background: state.stats.failed > 0 ? '#FEF3C7' : '#DCFCE7', color: state.stats.failed > 0 ? '#92400E' : '#166534', borderRadius: "50%", marginBottom: "1rem"}}>
          <Icon name={state.stats.failed > 0 ? 'alert-triangle' : 'check-circle'} style={{width: "30px", height: "30px"}} />
        </div>
        <h2 style={{margin: "0 0 0.75rem 0", color: "var(--color-navy-dark)"}}>Import &amp; Provisioning Complete</h2>

        <div style={{background: "#F8FAFC", border: "1px solid var(--color-border)", padding: "1.15rem", borderRadius: "8px", display: "inline-block", textAlign: "left", minWidth: "300px", marginBottom: "1.15rem"}}>
          <div style={{display: "flex", justifyContent: "space-between", marginBottom: "0.4rem"}}>
            <span>Provisioned Accounts (Auth + Firestore):</span>
            <strong style={{color: "#166534"}}>{state.stats.succeeded}</strong>
          </div>
          <div style={{display: "flex", justifyContent: "space-between", marginBottom: "0.4rem"}}>
            <span>Skipped Duplicates:</span>
            <strong style={{color: "#854D0E"}}>{state.stats.duplicate}</strong>
          </div>
          <div style={{display: "flex", justifyContent: "space-between", marginBottom: "0.4rem"}}>
            <span>Invalid Rows Skipped:</span>
            <strong style={{color: "#991B1B"}}>{state.stats.invalid}</strong>
          </div>
          <div style={{display: "flex", justifyContent: "space-between"}}>
            <span>Provisioning Failures:</span>
            <strong style={{color: "#DC2626"}}>{state.stats.failed}</strong>
          </div>
        </div>

        {hasFailures ? (<><div style={{display: "flex", gap: "0.5rem", justifyContent: "center", flexWrap: "wrap"}}>
            <button type="button" className="btn-secondary" data-action="downloadErrors" onClick={() => { downloadErrors('csv') }}>
              <Icon name="download" /> Download Failed / Error Report (.csv)
            </button>
            <button type="button" className="btn-secondary" data-action="downloadErrors" onClick={() => { downloadErrors('xlsx') }}>
              <Icon name="download-cloud" /> Download Failed / Error Report (.xlsx)
            </button>
          </div></>) : ''}
      </div></>);
  }

  function handleFileSelect(file:File) {
    const lower = (file && file.name ? file.name : '').toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
      UIService.showToast("Invalid file type. Supported formats: .xlsx, .xls, .csv.", "danger");
      return;
    }
    state.file = file;
    refresh();
  }

  function setFilter(status:string) {
    state.filterStatus = status;
    refresh();
  }

  function setSearch(query:string) {
    state.searchQuery = query;
    refresh();
  }

  function downloadErrors(format:"xlsx"|"csv" = 'xlsx') {
    ExcelImportService.downloadErrorReport(state.records, state.type === 'STUDENT' ? 'Students' : 'Faculty', format);
  }

  async function parseUploadedFile() {
    const file = state.file;
    if (!file) return;

    try {
      const parsed = await ExcelImportService.parseSpreadsheet(file);
      if (!active.current) return
      state.headers = parsed.headers || [];
      state.rawRows = parsed.rows || [];

      if (state.type === 'STUDENT') {
        const detected = BulkImportValidationService.autoDetectColumnMapping(state.headers);
        state.columnMapping = detected.mapping;
        state.unmappedHeaders = detected.unmappedHeaders;
        state.step = 2;
        refresh();
      } else {
        const validated = BulkImportValidationService.validateFaculty(state.rawRows);
        state.records = validated;
        state.stats.total = validated.length;
        state.stats.valid = validated.filter(r => r.__importStatus === 'VALID').length;
        state.stats.invalid = validated.filter(r => r.__importStatus === 'INVALID').length;
        state.stats.duplicate = validated.filter(r => r.__importStatus === 'DUPLICATE').length;
        state.step = 3;
        refresh();
      }
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Failed to parse spreadsheet.', "danger");
    }
  }

  async function runValidation() {
    try {
      const validated = await BulkImportValidationService.validateStudentsAsync(
        state.rawRows,
        state.columnMapping
      );
      state.records = validated;
      state.stats.total = validated.length;
      state.stats.valid = validated.filter(r => r.__importStatus === 'VALID').length;
      state.stats.invalid = validated.filter(r => r.__importStatus === 'INVALID').length;
      state.stats.duplicate = validated.filter(r => r.__importStatus === 'DUPLICATE').length;
      state.step = 3;
      refresh();
    } catch (err) {
      UIService.showToast((err instanceof Error ? err.message : String(err)) || 'Validation error occurred.', "danger");
    }
  }

  async function confirmImport() {
    const validRecords = state.records.filter(r => r.__importStatus === 'VALID');
    if (validRecords.length === 0) return;

    if (state.type !== 'STUDENT') {
      try {
        facultyService.bulkImportFaculty(validRecords);
        state.stats.succeeded = validRecords.length;
        state.stats.failed = 0;
        state.step = 5;
        refresh();
      } catch (err) {
        UIService.showToast("Failed during faculty import: " + (err instanceof Error ? err.message : String(err)), "danger");
      }
      return;
    }

    state.step = 4;
    state.provisioning = { completed: 0, total: validRecords.length, succeeded: 0, failed: 0, currentEmail: '' };
    refresh();

    try {
      const summary = await studentService.bulkProvisionStudents(validRecords, (prog) => {
        state.provisioning = {completed:prog.completed,total:prog.total,succeeded:prog.succeeded,failed:prog.failed,currentEmail:prog.currentEmail}
        refresh()
      });

      state.stats.succeeded = summary.succeeded;
      state.stats.failed = summary.failed;
      state.step = 5;
      refresh();
    } catch (err) {
      UIService.showToast("Bulk provisioning aborted: " + ((err instanceof Error ? err.message : String(err)) || 'Unknown error'), "danger");
      state.step = 3;
      refresh();
    }
  }
    let content: React.ReactNode
    let buttons: (ModalAction & {disabled?:boolean})[] = [];

    if (state.step === 1) {
      content = upload();
      buttons = [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: state.type === 'STUDENT' ? 'Parse & Map Columns' : 'Validate File',
          className: 'btn-primary',
          onClick: () => parseUploadedFile(),
          disabled: !state.file
        }
      ];
    } else if (state.step === 2) {
      content = _renderMappingStep();
      buttons = [
        { text: 'Back', className: 'btn-secondary', onClick: () => { state.step = 1; refresh(); } },
        { text: 'Run 7-Category Validation', className: 'btn-primary', onClick: () => runValidation() }
      ];
    } else if (state.step === 3) {
      content = _renderPreviewStep();
      buttons = [
        { text: 'Back to Mapping', className: 'btn-secondary', onClick: () => { state.step = state.type === 'STUDENT' ? 2 : 1; refresh(); } },
        {
          text: `Confirm & Provision (${state.stats.valid} Valid)`,
          className: 'btn-primary',
          onClick: () => confirmImport(),
          disabled: state.stats.valid === 0
        }
      ];
    } else if (state.step === 4) {
      content = _renderProgressStep();
      buttons = [];
    } else if (state.step === 5) {
      content = _renderSuccessStep();
      buttons = [
        {
          text: 'Done',
          className: 'btn-primary',
          onClick: () => {
            UIService.closeModal();
            done()
          }
        }
      ];
    }



  return <>
    <div key={state.step} id="modal-body" className="modal-body">{content}</div>
    <div className="modal-footer" id="modal-footer">
      {buttons.map(action=><button key={action.text} className={action.className} onClick={async ()=>{
        if (pending.current || action.disabled) return
        pending.current = true
        try {await action.onClick()} finally {pending.current = false}
      }}>{action.text}</button>)}
    </div>
  </>
}
