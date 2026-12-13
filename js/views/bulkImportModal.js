/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - BULK IMPORT MODAL
   7-Category Student Import & Provisioning:
   Step 1: Upload (.xlsx / .xls / .csv)
   Step 2: Flexible Column Mapping (for Students)
   Step 3: 7-Category Validation & Duplicate Preview
   Step 4: Sequential Account Provisioning (<progress> + status)
   Step 5: Completion Summary + Formula-Safe CSV / XLSX Error Reports
   ========================================================================== */

const BulkImportModal = {
  state: {
    type: 'STUDENT',
    step: 1,
    file: null,
    headers: [],
    rawRows: [],
    columnMapping: {},
    unmappedHeaders: [],
    records: [],
    filterStatus: 'ALL',
    searchQuery: '',
    provisioning: { completed: 0, total: 0, succeeded: 0, failed: 0, currentEmail: '' },
    stats: { total: 0, valid: 0, invalid: 0, duplicate: 0, succeeded: 0, failed: 0 }
  },

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  open(type = 'STUDENT') {
    this.state = {
      type,
      step: 1,
      file: null,
      headers: [],
      rawRows: [],
      columnMapping: {},
      unmappedHeaders: [],
      records: [],
      filterStatus: 'ALL',
      searchQuery: '',
      provisioning: { completed: 0, total: 0, succeeded: 0, failed: 0, currentEmail: '' },
      stats: { total: 0, valid: 0, invalid: 0, duplicate: 0, succeeded: 0, failed: 0 }
    };
    this.render();
  },

  close() {
    UIService.closeModal();
  },

  render() {
    const title = this.state.type === 'STUDENT' ? 'Import Students (Excel / CSV)' : 'Import Faculty (Excel / CSV)';
    let content = '';
    let buttons = [];

    if (this.state.step === 1) {
      content = this._renderUploadStep();
      buttons = [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => this.close() },
        {
          text: this.state.type === 'STUDENT' ? 'Parse & Map Columns' : 'Validate File',
          className: 'btn-primary',
          onClick: () => this.parseUploadedFile(),
          disabled: !this.state.file
        }
      ];
    } else if (this.state.step === 2) {
      content = this._renderMappingStep();
      buttons = [
        { text: 'Back', className: 'btn-secondary', onClick: () => { this.state.step = 1; this.render(); } },
        { text: 'Run 7-Category Validation', className: 'btn-primary', onClick: () => this.runValidation() }
      ];
    } else if (this.state.step === 3) {
      content = this._renderPreviewStep();
      buttons = [
        { text: 'Back to Mapping', className: 'btn-secondary', onClick: () => { this.state.step = this.state.type === 'STUDENT' ? 2 : 1; this.render(); } },
        {
          text: `Confirm & Provision (${this.state.stats.valid} Valid)`,
          className: 'btn-primary',
          onClick: () => this.confirmImport(),
          disabled: this.state.stats.valid === 0
        }
      ];
    } else if (this.state.step === 4) {
      content = this._renderProgressStep();
      buttons = [];
    } else if (this.state.step === 5) {
      content = this._renderSuccessStep();
      buttons = [
        {
          text: 'Done',
          className: 'btn-primary',
          onClick: () => {
            this.close();
            if (typeof StudentsView !== 'undefined' && App.currentView === 'students') {
              StudentsView.loadStudents(false);
            } else {
              App.renderCurrentView();
            }
          }
        }
      ];
    }

    UIService.openModal(title, content, buttons);

    if (this.state.step === 1) {
      const dropZone = document.getElementById('excel-drop-zone');
      const fileInput = document.getElementById('excel-file-input');
      if (dropZone && fileInput) {
        dropZone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropZone.style.borderColor = 'var(--color-primary)';
          dropZone.style.background = '#EFF6FF';
        });
        dropZone.addEventListener('dragleave', (e) => {
          e.preventDefault();
          dropZone.style.borderColor = '#CBD5E1';
          dropZone.style.background = '#F8FAFC';
        });
        dropZone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropZone.style.borderColor = '#CBD5E1';
          dropZone.style.background = '#F8FAFC';
          if (e.dataTransfer.files.length) {
            this.handleFileSelect(e.dataTransfer.files[0]);
          }
        });
        fileInput.addEventListener('change', (e) => {
          if (e.target.files.length) {
            this.handleFileSelect(e.target.files[0]);
          }
        });
      }
    }
  },

  _renderUploadStep() {
    return `
      <div style="text-align:center; padding:0.75rem;">
        <p style="margin-bottom:1.15rem; color:var(--color-text-muted); font-size:0.9rem;">
          Upload a student spreadsheet in <strong>.xlsx</strong>, <strong>.xls</strong>, or <strong>.csv</strong> format. Macros and formulas are never executed.
        </p>

        <div id="excel-drop-zone" style="
          border: 2px dashed #CBD5E1;
          border-radius: 10px;
          padding: 2.25rem 1.5rem;
          background: #F8FAFC;
          cursor: pointer;
          margin-bottom: 1.25rem;
        " onclick="document.getElementById('excel-file-input').click()">
          <i data-lucide="upload-cloud" style="width:44px; height:44px; color:var(--color-primary); margin-bottom:0.75rem;"></i>
          <h3 style="margin:0 0 0.4rem 0; font-size:1.05rem; color:var(--color-navy-dark);">Drag &amp; Drop Spreadsheet Here</h3>
          <p style="margin:0; font-size:0.86rem; color:var(--color-text-muted);">Supported: .xlsx, .xls, .csv (max 10 MB)</p>
          <input type="file" id="excel-file-input" accept=".xlsx,.xls,.csv" style="display:none;">
        </div>

        ${this.state.file ? `
          <div style="background:#EFF6FF; border:1px solid #BFDBFE; padding:0.75rem 1rem; border-radius:8px; display:inline-flex; align-items:center; gap:0.5rem; margin-bottom:1rem;">
            <i data-lucide="file-spreadsheet" style="color:#2563EB;"></i>
            <span style="font-weight:600; color:#1E40AF;">${this._escapeHtml(this.state.file.name)}</span>
          </div>
        ` : ''}

        <div>
          <button type="button" class="btn-secondary" onclick="ExcelImportService.${this.state.type === 'STUDENT' ? 'downloadStudentTemplate()' : 'downloadFacultyTemplate()'}">
            <i data-lucide="download"></i> Download ${this.state.type === 'STUDENT' ? '7-Category Student Template' : 'Faculty Template'}
          </button>
        </div>
      </div>
    `;
  },

  _renderMappingStep() {
    const schema = BulkImportValidationService.STUDENT_FIELD_SCHEMA || [];
    const categories = ['Personal', 'Contact', 'Parent', 'Address', 'Academic', 'Admission'];
    const headers = this.state.headers || [];
    const mappedSet = new Set(Object.values(this.state.columnMapping).filter(Boolean));
    const additionalCols = headers.filter(h => !mappedSet.has(h));

    return `
      <div style="font-size:0.86rem;">
        <div style="background:#EFF6FF; border:1px solid #BFDBFE; padding:0.75rem 0.9rem; border-radius:8px; margin-bottom:0.9rem; color:#1E3A8A;">
          <strong>${this.state.rawRows.length} rows detected.</strong> Map your spreadsheet columns below. Unmapped columns (${additionalCols.length}) will be preserved safely in <code>additionalInfo</code> (Category 7).
        </div>

        <div style="max-height:360px; overflow-y:auto; display:flex; flex-direction:column; gap:0.9rem; padding-right:4px;">
          ${categories.map(cat => {
            const fields = schema.filter(f => f.category === cat);
            return `
              <div style="border:1px solid #E2E8F0; border-radius:8px; padding:0.75rem; background:#FFF;">
                <div style="font-weight:800; font-size:0.78rem; text-transform:uppercase; letter-spacing:0.6px; color:#1D4ED8; margin-bottom:0.5rem;">Category: ${this._escapeHtml(cat)} Information</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:0.65rem;">
                  ${fields.map(f => `
                    <div>
                      <label class="form-label" style="font-size:0.76rem; margin-bottom:2px;">
                        ${this._escapeHtml(f.label)} ${f.required ? '<span style="color:#DC2626;">*</span>' : ''}
                      </label>
                      <select class="form-select" style="font-size:0.8rem; padding:0.35rem 0.5rem;" onchange="BulkImportModal.updateMapping('${this._escapeHtml(f.key)}', this.value)">
                        <option value="">-- Not Mapped --</option>
                        ${headers.map(h => `<option value="${this._escapeHtml(h)}" ${this.state.columnMapping[f.key] === h ? 'selected' : ''}>${this._escapeHtml(h)}</option>`).join('')}
                      </select>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  updateMapping(fieldKey, headerName) {
    this.state.columnMapping[fieldKey] = headerName || '';
  },

  _renderPreviewStep() {
    let filteredRecords = this.state.records;
    if (this.state.filterStatus !== 'ALL') {
      filteredRecords = filteredRecords.filter(r => r.__importStatus === this.state.filterStatus);
    }

    if (this.state.searchQuery) {
      const q = this.state.searchQuery.toLowerCase();
      filteredRecords = filteredRecords.filter(r =>
        String(r['Name'] || '').toLowerCase().includes(q) ||
        String(r['Roll No'] || '').toLowerCase().includes(q) ||
        String(r['Generated Email'] || '').toLowerCase().includes(q) ||
        String(r['Department'] || '').toLowerCase().includes(q)
      );
    }

    return `
      <div style="margin-bottom:0.85rem; display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; justify-content:space-between;">
        <div style="display:flex; gap:0.65rem; flex-wrap:wrap;">
          <div style="background:#F1F5F9; padding:0.45rem 0.85rem; border-radius:6px; text-align:center;">
            <div style="font-size:1.15rem; font-weight:800;">${this.state.stats.total}</div>
            <div style="font-size:0.7rem; font-weight:700; color:#64748B;">TOTAL</div>
          </div>
          <div style="background:#DCFCE7; padding:0.45rem 0.85rem; border-radius:6px; text-align:center;">
            <div style="font-size:1.15rem; font-weight:800; color:#166534;">${this.state.stats.valid}</div>
            <div style="font-size:0.7rem; font-weight:700; color:#166534;">VALID</div>
          </div>
          <div style="background:#FEF9C3; padding:0.45rem 0.85rem; border-radius:6px; text-align:center;">
            <div style="font-size:1.15rem; font-weight:800; color:#854D0E;">${this.state.stats.duplicate}</div>
            <div style="font-size:0.7rem; font-weight:700; color:#854D0E;">DUPLICATES</div>
          </div>
          <div style="background:#FEE2E2; padding:0.45rem 0.85rem; border-radius:6px; text-align:center;">
            <div style="font-size:1.15rem; font-weight:800; color:#991B1B;">${this.state.stats.invalid}</div>
            <div style="font-size:0.7rem; font-weight:700; color:#991B1B;">INVALID</div>
          </div>
        </div>

        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
          <button type="button" class="btn-secondary btn-sm" onclick="BulkImportModal.downloadErrors('csv')" ${this.state.stats.invalid === 0 && this.state.stats.duplicate === 0 ? 'disabled' : ''}>
            <i data-lucide="download"></i> Errors (.csv)
          </button>
          <button type="button" class="btn-secondary btn-sm" onclick="BulkImportModal.downloadErrors('xlsx')" ${this.state.stats.invalid === 0 && this.state.stats.duplicate === 0 ? 'disabled' : ''}>
            <i data-lucide="download-cloud"></i> Errors (.xlsx)
          </button>
        </div>
      </div>

      <div style="background:#FFFBEB; border:1px solid #FEF3C7; color:#92400E; padding:0.65rem 0.85rem; border-radius:6px; margin-bottom:0.85rem; font-size:0.82rem;">
        <strong>Duplicate Policy:</strong> Existing students are automatically skipped and never overwritten. Valid rows create Auth accounts (with activation email) + split Firestore records.
      </div>

      <div style="display:flex; gap:0.5rem; margin-bottom:0.85rem; align-items:center;">
        <input type="text" class="form-input" placeholder="Search preview..." style="width:220px; padding:0.4rem 0.75rem; font-size:0.85rem;" value="${this._escapeHtml(this.state.searchQuery)}" oninput="BulkImportModal.setSearch(this.value)">
        <select class="form-select" style="padding:0.4rem 0.75rem; font-size:0.85rem;" onchange="BulkImportModal.setFilter(this.value)">
          <option value="ALL" ${this.state.filterStatus === 'ALL' ? 'selected' : ''}>All Records</option>
          <option value="VALID" ${this.state.filterStatus === 'VALID' ? 'selected' : ''}>Valid Only</option>
          <option value="INVALID" ${this.state.filterStatus === 'INVALID' ? 'selected' : ''}>Invalid Only</option>
          <option value="DUPLICATE" ${this.state.filterStatus === 'DUPLICATE' ? 'selected' : ''}>Duplicates Only</option>
        </select>
      </div>

      <div class="table-responsive" style="max-height: 340px; overflow-y: auto; border:1px solid var(--color-border); border-radius:8px;">
        <table class="data-table">
          <thead style="position: sticky; top: 0; z-index: 1;">
            <tr>
              <th style="width:55px;">Row</th>
              <th>Name</th>
              <th>${this.state.type === 'STUDENT' ? 'Roll No & Email' : 'Emp ID'}</th>
              <th>Department</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRecords.length === 0 ? `
              <tr><td colspan="6" style="text-align:center;">No records match your filter.</td></tr>
            ` : filteredRecords.map(r => {
              let statusBadge = '';
              if (r.__importStatus === 'VALID') statusBadge = '<span style="background:#DCFCE7; color:#166534; padding:2px 6px; border-radius:4px; font-weight:700; font-size:0.72rem;">VALID</span>';
              else if (r.__importStatus === 'DUPLICATE') statusBadge = '<span style="background:#FEF9C3; color:#854D0E; padding:2px 6px; border-radius:4px; font-weight:700; font-size:0.72rem;">DUPLICATE</span>';
              else statusBadge = '<span style="background:#FEE2E2; color:#991B1B; padding:2px 6px; border-radius:4px; font-weight:700; font-size:0.72rem;">INVALID</span>';

              return `
                <tr style="${r.__importStatus !== 'VALID' ? 'background:#FAFAFA;' : ''}">
                  <td>${this._escapeHtml(r.__originalRowIndex)}</td>
                  <td>${this._escapeHtml(r['Name'] || '')}</td>
                  <td>
                    <code>${this._escapeHtml(this.state.type === 'STUDENT' ? (r['Roll No'] || '') : (r['Employee ID'] || ''))}</code>
                    ${r['Generated Email'] ? `<div style="font-size:0.72rem; color:#475569;">${this._escapeHtml(r['Generated Email'])}</div>` : ''}
                  </td>
                  <td>${this._escapeHtml(r['Department'] || '')}</td>
                  <td>${statusBadge}</td>
                  <td style="font-size:0.8rem;">${this._escapeHtml(r.__importError || 'Ready to provision')}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  _renderProgressStep() {
    const p = this.state.provisioning;
    const pct = p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0;
    return `
      <div style="padding:2rem 1rem; text-align:center;">
        <h3 style="margin:0 0 0.75rem; color:var(--color-navy-dark);">Provisioning Student Accounts...</h3>
        <div style="max-width:420px; margin:0 auto 0.75rem;">
          <label for="bulk-import-progress" style="display:block; font-size:0.84rem; color:#475569; margin-bottom:0.4rem;">
            ${p.completed} of ${p.total} processed (${pct}%)
          </label>
          <progress id="bulk-import-progress" max="${Math.max(1, p.total)}" value="${p.completed}" style="width:100%; height:14px; accent-color:#1D4ED8;"></progress>
        </div>
        <div id="bulk-import-status" role="status" aria-live="polite" style="font-size:0.85rem; color:#475569;">
          ${p.currentEmail ? `Provisioning ${this._escapeHtml(p.currentEmail)}...` : 'Initializing batch provisioning...'}
          (Succeeded: ${p.succeeded}, Failed: ${p.failed})
        </div>
      </div>
    `;
  },

  _renderSuccessStep() {
    const hasFailures = this.state.stats.invalid > 0 || this.state.stats.duplicate > 0 || this.state.stats.failed > 0;
    return `
      <div style="text-align:center; padding:1.5rem 1rem;">
        <div style="display:inline-flex; align-items:center; justify-content:center; width:60px; height:60px; background:${this.state.stats.failed > 0 ? '#FEF3C7' : '#DCFCE7'}; color:${this.state.stats.failed > 0 ? '#92400E' : '#166534'}; border-radius:50%; margin-bottom:1rem;">
          <i data-lucide="${this.state.stats.failed > 0 ? 'alert-triangle' : 'check-circle'}" style="width:30px; height:30px;"></i>
        </div>
        <h2 style="margin:0 0 0.75rem 0; color:var(--color-navy-dark);">Import &amp; Provisioning Complete</h2>

        <div style="background:#F8FAFC; border:1px solid var(--color-border); padding:1.15rem; border-radius:8px; display:inline-block; text-align:left; min-width:300px; margin-bottom:1.15rem;">
          <div style="display:flex; justify-content:space-between; margin-bottom:0.4rem;">
            <span>Provisioned Accounts (Auth + Firestore):</span>
            <strong style="color:#166534;">${this.state.stats.succeeded}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:0.4rem;">
            <span>Skipped Duplicates:</span>
            <strong style="color:#854D0E;">${this.state.stats.duplicate}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:0.4rem;">
            <span>Invalid Rows Skipped:</span>
            <strong style="color:#991B1B;">${this.state.stats.invalid}</strong>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <span>Provisioning Failures:</span>
            <strong style="color:#DC2626;">${this.state.stats.failed}</strong>
          </div>
        </div>

        ${hasFailures ? `
          <div style="display:flex; gap:0.5rem; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn-secondary" onclick="BulkImportModal.downloadErrors('csv')">
              <i data-lucide="download"></i> Download Failed / Error Report (.csv)
            </button>
            <button type="button" class="btn-secondary" onclick="BulkImportModal.downloadErrors('xlsx')">
              <i data-lucide="download-cloud"></i> Download Failed / Error Report (.xlsx)
            </button>
          </div>
        ` : ''}
      </div>
    `;
  },

  handleFileSelect(file) {
    const lower = (file && file.name ? file.name : '').toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
      UIService.showToast("Invalid file type. Supported formats: .xlsx, .xls, .csv.", "danger");
      return;
    }
    this.state.file = file;
    this.render();
  },

  setFilter(status) {
    this.state.filterStatus = status;
    this.render();
  },

  setSearch(query) {
    this.state.searchQuery = query;
    this.render();
  },

  downloadErrors(format = 'xlsx') {
    ExcelImportService.downloadErrorReport(this.state.records, this.state.type === 'STUDENT' ? 'Students' : 'Faculty', format);
  },

  async parseUploadedFile() {
    const file = this.state.file;
    if (!file) return;

    try {
      const parsed = await ExcelImportService.parseSpreadsheet(file);
      this.state.headers = parsed.headers || [];
      this.state.rawRows = parsed.rows || [];

      if (this.state.type === 'STUDENT') {
        const detected = BulkImportValidationService.autoDetectColumnMapping(this.state.headers);
        this.state.columnMapping = detected.mapping;
        this.state.unmappedHeaders = detected.unmappedHeaders;
        this.state.step = 2;
        this.render();
      } else {
        const validated = BulkImportValidationService.validateFaculty(this.state.rawRows);
        this.state.records = validated;
        this.state.stats.total = validated.length;
        this.state.stats.valid = validated.filter(r => r.__importStatus === 'VALID').length;
        this.state.stats.invalid = validated.filter(r => r.__importStatus === 'INVALID').length;
        this.state.stats.duplicate = validated.filter(r => r.__importStatus === 'DUPLICATE').length;
        this.state.step = 3;
        this.render();
      }
    } catch (err) {
      UIService.showToast(err.message || 'Failed to parse spreadsheet.', "danger");
    }
  },

  async runValidation() {
    try {
      const validated = await BulkImportValidationService.validateStudentsAsync(
        this.state.rawRows,
        this.state.columnMapping
      );
      this.state.records = validated;
      this.state.stats.total = validated.length;
      this.state.stats.valid = validated.filter(r => r.__importStatus === 'VALID').length;
      this.state.stats.invalid = validated.filter(r => r.__importStatus === 'INVALID').length;
      this.state.stats.duplicate = validated.filter(r => r.__importStatus === 'DUPLICATE').length;
      this.state.step = 3;
      this.render();
    } catch (err) {
      UIService.showToast(err.message || 'Validation error occurred.', "danger");
    }
  },

  async confirmImport() {
    const validRecords = this.state.records.filter(r => r.__importStatus === 'VALID');
    if (validRecords.length === 0) return;

    if (this.state.type !== 'STUDENT') {
      try {
        facultyService.bulkImportFaculty(validRecords);
        this.state.stats.succeeded = validRecords.length;
        this.state.stats.failed = 0;
        this.state.step = 5;
        this.render();
      } catch (err) {
        UIService.showToast("Failed during faculty import: " + err.message, "danger");
      }
      return;
    }

    this.state.step = 4;
    this.state.provisioning = { completed: 0, total: validRecords.length, succeeded: 0, failed: 0, currentEmail: '' };
    this.render();

    try {
      const summary = await studentService.bulkProvisionStudents(validRecords, (prog) => {
        this.state.provisioning = prog;
        const bar = document.getElementById('bulk-import-progress');
        const statusEl = document.getElementById('bulk-import-status');
        if (bar) {
          bar.max = Math.max(1, prog.total);
          bar.value = prog.completed;
        }
        if (statusEl) {
          statusEl.textContent = `Provisioning ${prog.currentEmail || ''}... (${prog.completed}/${prog.total}, Succeeded: ${prog.succeeded}, Failed: ${prog.failed})`;
        }
      });

      this.state.stats.succeeded = summary.succeeded;
      this.state.stats.failed = summary.failed;
      this.state.step = 5;
      this.render();
    } catch (err) {
      UIService.showToast("Bulk provisioning aborted: " + (err.message || 'Unknown error'), "danger");
      this.state.step = 3;
      this.render();
    }
  }
};

window.BulkImportModal = BulkImportModal;
