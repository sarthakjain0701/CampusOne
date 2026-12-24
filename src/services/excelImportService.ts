/* ==========================================================================
   POORNIMA ATTENDANCE SYSTEM (PAS) - EXCEL & CSV IMPORT SERVICE
   Supports .xlsx, .xls, and .csv parsing without macro/formula evaluation,
   preserves leading zeros, parses Excel serial dates, and sanitizes CSV/XLSX
   error exports against spreadsheet formula injection.
   ========================================================================== */

const ExcelImportService = {
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10 MB

  /**
   * Sanitizes a cell value before exporting to CSV or XLSX so formula prefixes
   * (=, +, -, @, \t, \r) cannot execute as spreadsheet formulas.
   */
  sanitizeForSpreadsheetExport(value: unknown) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (/^[\s\t\r]*[=+\-@\t\r]/.test(str) || /^[=+\-@\t\r]/.test(str)) {
      return `'${str}`;
    }
    return str;
  },

  /**
   * Escapes a single CSV field per RFC 4180 and neutralizes formula prefixes.
   */
  _toCsvCell(value: unknown) {
    const safe = this.sanitizeForSpreadsheetExport(value);
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  },

  /**
   * Converts an Excel numeric serial date (e.g. 45321) into YYYY-MM-DD.
   */
  formatExcelSerialDate(serial: number) {
    if (typeof serial !== 'number' || !Number.isFinite(serial) || serial < 1 || serial > 2958465) {
      return '';
    }
    if (typeof XLSX !== 'undefined' && XLSX.SSF && typeof XLSX.SSF.parse_date_code === 'function') {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
      }
    }
    // Excel epoch: Dec 30, 1899 UTC
    const utcMs = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
    const d = new Date(utcMs);
    if (isNaN(d.getTime())) return '';
    return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  },

  /**
   * RFC-4180 CSV parser preserving exact raw string tokens (keeps leading zeros).
   */
  parseCsvText(text: string) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentField += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentField += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
    }

    const nonEmptyRows = rows.filter(r => r.some(cell => cell !== ''));
    if (nonEmptyRows.length < 2) {
      throw new Error('CSV file must include a header row and at least one student row.');
    }

    const headers = nonEmptyRows[0].map((h, idx) => h || `Column_${idx + 1}`);
    return nonEmptyRows.slice(1).map(row => {
      const obj: Record<string,string> = {};
      headers.forEach((header, idx) => {
        obj[header] = row[idx] !== undefined ? String(row[idx]).trim() : '';
      });
      return obj;
    });
  },

  /**
   * Standard 7-category Student Excel Template (.xlsx).
   */
  downloadStudentTemplate() {
    if (typeof XLSX === 'undefined') {
      UIService.showToast("Excel library not loaded. Please try again.", "danger");
      return;
    }

    const dataSheet = [
      [
        "Full Name", "First Name", "Date of Birth", "Gender",
        "Student Mobile", "Email Address",
        "Father Name", "Mother Name", "Father Mobile", "Mother Mobile",
        "Permanent Address", "Residential Address", "City", "State", "PIN Code",
        "Enrollment No", "Registration No", "Roll No", "Programme", "Department", "Branch", "Semester", "Section",
        "Admission No", "Admission Date", "Academic Year",
        "Blood Group"
      ],
      [
        "Shivansh Jain", "Shivansh", "2006-05-14", "Male",
        "9829000000", "2026pietcsshivansh151@poornima.org",
        "Rajesh Jain", "Sunita Jain", "9829000010", "9829000011",
        "42 Malviya Nagar, Jaipur", "42 Malviya Nagar, Jaipur", "Jaipur", "Rajasthan", "302017",
        "0026PIETCS151", "PIET26CS151", "26EPTCS151", "B.Tech", "Computer Science & Engineering", "CSE", "2", "A",
        "ADM20260151", "2026-07-15", "2025–26",
        "O+"
      ],
      [
        "Aarav Sharma", "Aarav", "2006-08-22", "Male",
        "9829000001", "",
        "Vikas Sharma", "Meera Sharma", "9829000021", "",
        "18 Vaishali Nagar, Jaipur", "Hostel Block B, PIET Campus", "Jaipur", "Rajasthan", "302021",
        "0026PIETIT001", "PIET26IT001", "26EPTIT001", "B.Tech", "Information Technology", "IT", "2", "B",
        "ADM20260001", "2026-07-16", "2025–26",
        "B+"
      ]
    ];

    const instructionsSheet = [
      ["CAMPUSONE — 7-CATEGORY STUDENT IMPORT INSTRUCTIONS"],
      [""],
      ["1. Supported formats: .xlsx, .xls, and .csv (macros/formulas are never executed)."],
      ["2. CampusOne fixed template headers are pre-mapped automatically; custom college columns can also be mapped in the modal."],
      ["3. Categories included: Personal, Contact, Parent, Address, Academic, Admission, plus Additional columns (e.g. Blood Group)."],
      ["4. Leading zeros in Enrollment No, Registration No, Roll No, Admission No, PIN Code, and Mobile are preserved when stored as text."],
      ["5. Dates should be YYYY-MM-DD (DD/MM/YYYY and Excel date cells are also parsed safely)."],
      ["6. Leave Email Address blank (or supply a personal alternate email) to auto-generate the official @poornima.org institutional login email."],
      ["7. Existing duplicate records are automatically skipped and never overwritten."]
    ];

    this._triggerDownload(dataSheet, instructionsSheet, "CampusOne_Student_7Cat_Template.xlsx");
  },

  downloadFacultyTemplate() {
    if (typeof XLSX === 'undefined') {
      UIService.showToast("Excel library not loaded. Please try again.", "danger");
      return;
    }

    const dataSheet = [
      ["Employee ID", "Name", "First Name", "Last Name", "Department", "Designation", "Qualification", "Specialization", "Phone", "Status"],
      ["EMP001", "Dr. Rajesh Kumar", "Rajesh", "Kumar", "Computer Science & Engineering", "Professor", "Ph.D.", "Data Science", "+91 98290 11111", "ACTIVE"],
      ["EMP002", "Ms. Priya Sharma", "Priya", "Sharma", "Information Technology", "Assistant Professor", "M.Tech", "Networking", "+91 98290 22222", "ACTIVE"]
    ];

    const instructionsSheet = [
      ["FACULTY IMPORT INSTRUCTIONS"],
      [""],
      ["1. Required Columns: Employee ID, Name, First Name, Last Name, Department."],
      ["2. Department must match existing departments (e.g., Computer Science & Engineering)."],
      ["3. Employee ID must be unique."],
      ["4. Status should be ACTIVE or INACTIVE."]
    ];

    this._triggerDownload(dataSheet, instructionsSheet, "Faculty_Import_Template.xlsx");
  },

  /**
   * Generates a formula-safe validation/failure error report in .csv or .xlsx.
   */
  downloadErrorReport(records: DocumentFields[], type = "Students", format = "xlsx"): void {
    const failedRecords = (records || []).filter(r => r.__importStatus && r.__importStatus !== 'VALID');
    if (failedRecords.length === 0) {
      if (typeof UIService !== 'undefined' && UIService.showToast) {
        UIService.showToast("No invalid or failed records to export.", "info");
      }
      return;
    }

    const allKeys = new Set<string>();
    failedRecords.forEach(r => {
      const sourceObj = r.__rawRow && typeof r.__rawRow === 'object' ? r.__rawRow : r;
      Object.keys(sourceObj).forEach(k => {
        if (!k.startsWith('__')) allKeys.add(k);
      });
    });

    const headers = [...Array.from(allKeys), "Row Number", "Import Status", "Error Reason"];

    if (String(format).toLowerCase() === 'csv') {
      const lines = [headers.map(h => this._toCsvCell(h)).join(',')];
      failedRecords.forEach(r => {
        const src = r.__rawRow && typeof r.__rawRow === 'object' ? r.__rawRow : r;
        const row = headers.map(h => {
          if (h === "Row Number") return this._toCsvCell(r.__originalRowIndex || '');
          if (h === "Import Status") return this._toCsvCell(r.__importStatus || '');
          if (h === "Error Reason") return this._toCsvCell(r.__importError || '');
          return this._toCsvCell(src[h] !== undefined ? src[h] : "");
        });
        lines.push(row.join(','));
      });
      const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}_Import_Error_Report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    if (typeof XLSX === 'undefined') {
      return this.downloadErrorReport(records, type, 'csv');
    }

    const dataSheet = [headers.map(h => this.sanitizeForSpreadsheetExport(h))];
    failedRecords.forEach(r => {
      const src = r.__rawRow && typeof r.__rawRow === 'object' ? r.__rawRow : r;
      const row = headers.map(h => {
        if (h === "Row Number") return r.__originalRowIndex || '';
        if (h === "Import Status") return this.sanitizeForSpreadsheetExport(r.__importStatus || '');
        if (h === "Error Reason") return this.sanitizeForSpreadsheetExport(r.__importError || '');
        return this.sanitizeForSpreadsheetExport(src[h] !== undefined ? src[h] : "");
      });
      dataSheet.push(row);
    });

    this._triggerDownload(dataSheet, null, `${type}_Import_Error_Report.xlsx`);
  },

  _triggerDownload(data: unknown[][], instructions: unknown[][] | null, filename: string) {
    const wb = XLSX.utils.book_new();
    const wsData = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, wsData, "Data");

    if (instructions) {
      const wsInstr = XLSX.utils.aoa_to_sheet(instructions);
      wsInstr['!cols'] = [{ wch: 100 }];
      XLSX.utils.book_append_sheet(wb, wsInstr, "Instructions");
    }

    XLSX.writeFile(wb, filename);
  },

  /**
   * Parses .xlsx, .xls, or .csv into raw row objects preserving leading zeros.
   */
  parseSpreadsheet(file: File) {
    return new Promise<{headers: string[];rows:DocumentFields[];fileType:'csv'|'xls'|'xlsx'}>((resolve, reject) => {
      if (!file || !file.name) {
        reject(new Error("No file selected."));
        return;
      }
      if (file.size > this.MAX_FILE_SIZE_BYTES) {
        reject(new Error("Spreadsheet exceeds the 10 MB size limit."));
        return;
      }

      const lowerName = file.name.toLowerCase().trim();
      const isCsv = lowerName.endsWith('.csv');
      const isXlsx = lowerName.endsWith('.xlsx');
      const isXls = lowerName.endsWith('.xls');

      if (!isCsv && !isXlsx && !isXls) {
        reject(new Error("Unsupported file type. Please upload a .xlsx, .xls, or .csv file."));
        return;
      }

      if (isCsv) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const rows = this.parseCsvText(e.target!.result as string);
            resolve({
              headers: Object.keys(rows[0] || {}),
              rows,
              fileType: 'csv'
            });
          } catch (err) {
            reject(new Error("Failed to parse CSV file: " + (err as ServiceFailure).message, { cause: err }));
          }
        };
        reader.onerror = () => reject(new Error("Failed to read CSV file."));
        reader.readAsText(file, 'UTF-8');
        return;
      }

      if (typeof XLSX === 'undefined') {
        reject(new Error("Excel parser library is not loaded."));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target!.result as ArrayBuffer);
          const workbook = XLSX.read(data, {
            type: 'array',
            bookVBA: false,
            cellFormula: false,
            cellHTML: false,
            cellNF: true,
            cellDates: false
          });

          if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            throw new Error("Excel file has no worksheets.");
          }

          let targetSheetName = workbook.SheetNames.find(n => n.toLowerCase() === 'data') || workbook.SheetNames[0];
          if (workbook.SheetNames.includes('Data')) targetSheetName = 'Data';

          const worksheet = workbook.Sheets[targetSheetName];
          const ref = worksheet && worksheet['!ref'];
          if (!ref) {
            throw new Error(`Worksheet '${targetSheetName}' is empty.`);
          }

          const range = XLSX.utils.decode_range(ref);
          const headers = [];
          for (let c = range.s.c; c <= range.e.c; c++) {
            const addr = XLSX.utils.encode_cell({ r: range.s.r, c });
            const cell = worksheet[addr];
            const hVal = cell ? (cell.w !== undefined ? String(cell.w).trim() : String(cell.v ?? '').trim()) : '';
            headers.push(hVal || `Column_${c + 1}`);
          }

          const rows = [];
          for (let r = range.s.r + 1; r <= range.e.r; r++) {
            const obj: Record<string,string> = {};
            let hasAnyValue = false;
            headers.forEach((header, idx) => {
              const c = range.s.c + idx;
              const addr = XLSX.utils.encode_cell({ r, c });
              const cell = worksheet[addr];
              if (!cell) {
                obj[header] = '';
                return;
              }
              let valStr = '';
              const headerLower = header.toLowerCase();
              const isDateCol = headerLower.includes('date') || headerLower.includes('dob') || headerLower.includes('birth');
              const isExcelDate = cell.t === 'n' && ((cell.z && XLSX.SSF && XLSX.SSF.is_date && XLSX.SSF.is_date(cell.z)) || (isDateCol && cell.v > 1000 && cell.v < 100000));

              if (isExcelDate) {
                valStr = this.formatExcelSerialDate(cell.v) || String(cell.w ?? cell.v ?? '').trim();
              } else if (cell.t === 'n' && cell.w !== undefined && !/[eE][+-]?\d+/.test(String(cell.w))) {
                valStr = String(cell.w).trim();
              } else {
                valStr = String(cell.v !== undefined ? cell.v : (cell.w || '')).trim();
              }
              if (valStr !== '') hasAnyValue = true;
              obj[header] = valStr;
            });
            if (hasAnyValue) rows.push(obj);
          }

          if (rows.length === 0) {
            throw new Error(`Worksheet '${targetSheetName}' has no data rows.`);
          }

          resolve({
            headers,
            rows,
            fileType: isXls ? 'xls' : 'xlsx'
          });
        } catch (error) {
          reject(new Error("Failed to parse spreadsheet: " + (error as ServiceFailure).message, { cause: error }));
        }
      };

      reader.onerror = () => reject(new Error("Failed to read file from disk."));
      reader.readAsArrayBuffer(file);
    });
  },

  /**
   * Backward-compatible wrapper returning the row array directly.
   */
  async parseExcel(file: File) {
    const parsed = await this.parseSpreadsheet(file);
    return parsed.rows;
  }
};

window.ExcelImportService = ExcelImportService;

