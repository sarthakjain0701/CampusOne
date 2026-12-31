import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { openReactModal } from '../ui/Overlays'
import { field } from './Catalog'

export function TimetableView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    active:false,
  // Active View State
  activeTab: authService.getCurrentUser()?.role==='ADMIN'?'scheduled':'weekly', // 'weekly' | 'scheduled'
  viewMode: 'grid', // 'grid' | 'list' (for Weekly Timetable tab)

  // Scheduled Slots Table State
  searchQuery: '',
  dateFilter: 'ALL', // 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'SPECIFIC' | 'RANGE'
  specificDate: '',
  startDate: '',
  endDate: '',
  selectedDay: 'ALL',
  selectedDepartment: 'ALL',
  selectedSection: 'ALL',
  selectedFaculty: 'ALL',
  selectedSubject: 'ALL',
  selectedStatus: 'ALL',
  sortBy: 'date',
  sortOrder: 'asc',
  page: 1,
  pageSize: 10,

  loading: true,

    _isFetching:false,error:null as string|null,myStudent:null as DocumentFields|null,
    timetablesData:{
      weekly:[] as DocumentFields[],scheduledSlots:null as DocumentFields|null,stats:null as DocumentFields|null,
      faculty:null as DocumentFields[]|null,students:null as DocumentFields[]|null,classes:null as DocumentFields[]|null,
      departments:null as DocumentFields[]|null,subjects:null as DocumentFields[]|null
    }
  }))
  useLayoutEffect(()=>{
    let cancelled=false

    state.active=true
    queueMicrotask(()=>{
      if(cancelled)return
      void fetchData()
    })
    return ()=>{cancelled=true;state.active=false;}
  },[state])

  function retry(){state.error=null;state.loading=true;refresh();void fetchData()}
  async function fetchData() {
    // Prevent duplicate concurrent fetches
    if (state._isFetching) return;
    state._isFetching = true;

    try {
      // ── Get authenticated user using the project's standard pattern ──
      const user = (typeof authService !== 'undefined') ? authService.getCurrentUser() : null;
      if (!user) {
        state.loading = false;
        state.error = "Authentication required. Please log in.";
        state._isFetching = false;
        if(state.active)refresh();
        return;
      }

      const fetchPromise = (async () => {
        if (!state.timetablesData.faculty) {
          if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
            try { state.timetablesData.faculty = await facultyService.getFacultyFromFirestore(); }
            catch(e) { state.timetablesData.faculty = (state.timetablesData && state.timetablesData.faculty) || []; }
          } else {
            state.timetablesData.faculty = (state.timetablesData && state.timetablesData.faculty) || [];
          }
        }
        if (!state.timetablesData.students) {
          if (typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
            try { state.timetablesData.students = await studentService.getStudentsFromFirestore(); }
            catch(e) { state.timetablesData.students = typeof studentService !== 'undefined' ? studentService.getStudents() : []; }
          } else {
            state.timetablesData.students = typeof studentService !== 'undefined' ? studentService.getStudents() : [];
          }
        }

        if (!state.timetablesData.subjects) {
          if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
            try { state.timetablesData.subjects = await subjectService.getSubjectsFromFirestore(); }
            catch(e) { state.timetablesData.subjects = (state.timetablesData && state.timetablesData.subjects) || []; }
          } else {
            state.timetablesData.subjects = (state.timetablesData && state.timetablesData.subjects) || [];
          }
        }

        if (!state.timetablesData.classes) {
          if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
            try { state.timetablesData.classes = await classService.getClassesFromFirestore(); }
            catch(e) { state.timetablesData.classes = (state.timetablesData && state.timetablesData.classes) || []; }
          } else {
            state.timetablesData.classes = (state.timetablesData && state.timetablesData.classes) || [];
          }
        }

        if (!state.timetablesData.departments) {
          if (typeof departmentService !== 'undefined' && departmentService.getDepartmentsFromFirestore) {
            try { state.timetablesData.departments = await departmentService.getDepartmentsFromFirestore(); }
            catch(e) { state.timetablesData.departments = (state.timetablesData && state.timetablesData.departments) || []; }
          } else {
            state.timetablesData.departments = (state.timetablesData && state.timetablesData.departments) || [];
          }
        }

        // ── Resolve student profile for STUDENT role using centralized resolver ──
        if (state.activeTab === 'weekly') {
          if (user.role === 'STUDENT' && typeof studentService !== 'undefined' && studentService.resolveStudentProfile) {
            try {
              state.myStudent = await studentService.resolveStudentProfile(user);
            } catch (resolveErr) {
              console.warn('TimetableView: Could not resolve student profile:', resolveErr);
              state.myStudent = null;
            }
          }
          state.timetablesData.weekly = await TimetableService.getAllTimetables();
        } else {
          const queryOptions = {
            search: state.searchQuery,
            dateFilter: state.dateFilter,
            specificDate: state.specificDate,
            startDate: state.startDate,
            endDate: state.endDate,
            day: state.selectedDay,
            department: state.selectedDepartment,
            section: state.selectedSection,
            facultyId: state.selectedFaculty,
            subjectId: state.selectedSubject,
            status: state.selectedStatus,
            sortBy: state.sortBy,
            sortOrder: state.sortOrder,
            page: state.page,
            pageSize: state.pageSize
          };
          state.timetablesData.stats = await TimetableService.getSummaryStats();
          state.timetablesData.scheduledSlots = await TimetableService.getScheduledSlots(queryOptions);
        }
      })();

      let reqTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise((_, reject) => {
        reqTimeoutId = setTimeout(() => reject(new Error('Request timed out')), 10000);
      });
      await Promise.race([fetchPromise, timeoutPromise]).finally(() => {
        if (reqTimeoutId !== undefined) clearTimeout(reqTimeoutId);
      });

      state.loading = false;
      state.error = null;
      state._isFetching = false;
      if(state.active)refresh();
    } catch (err) {
      state.loading = false;
      state.error = "Unable to load timetable.";
      state._isFetching = false;
      console.error("Failed to load timetables:", err);
      if(state.active)refresh();
    }
  }

  function setActiveTab(tabName:string) {
    state.activeTab = tabName;
    state.loading = true;
    if(state.active)refresh();
    void fetchData();
  }

  // =========================================================================
  // TAB 1: WEEKLY TIMETABLE VIEW
  // =========================================================================
  function renderWeeklyTab(user:SessionUser) {
    const isAdmin = user.role === 'ADMIN';
    const classes = (state.timetablesData && state.timetablesData.classes) || [];

    let sectionId = state.selectedSection !== 'ALL' ? state.selectedSection : (classes[0] ? classes[0].id : 'CLS001');

    if (user.role === 'STUDENT') {
      const studentList = state.timetablesData.students || [];
      const student = state.myStudent || studentList.find(s => s.email === user.email || s.userId === user.uid) || {};
      const classObj = classes.find(c => c.department === student.department && Number(c.semester) === Number(student.semester) && c.section === student.section);
      sectionId = classObj ? classObj.id : (student.classId || 'CLS001');
    }

    const rawTimetable = state.timetablesData.weekly || [];
    let filtered = rawTimetable.filter(t => (t.sectionId === sectionId || t.classId === sectionId) && t.status === 'ACTIVE');

    if (state.selectedDay !== 'ALL') {
      filtered = filtered.filter(t => t.day && t.day.toLowerCase() === state.selectedDay.toLowerCase());
    }

    const selectedClass = classes.find(c => c.id === sectionId);

    return (<><div className="glass-panel" style={{marginBottom: "1.5rem", padding: "1.25rem"}}>
        <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem"}}>
          <div style={{display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap"}}>
            {isAdmin ? (<><div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
                <label style={{fontWeight: "700", fontSize: "0.85rem", color: "var(--color-navy-dark)"}}>Select Class:</label>
                <select value={sectionId} className="form-control" style={{minWidth: "180px", fontWeight: "600"}} data-action="TimetableView.handleWeeklySectionChange" onChange={event => { handleWeeklySectionChange(event.currentTarget.value) }}>
                  {classes.map(c => (<option key={c.id} value={c.id}>{c.name} ({c.department || 'CSE'})</option>))}
                </select>
              </div></>) : (<><div style={{fontWeight: "700", fontSize: "0.95rem", color: "var(--color-navy-dark)"}}>
                Class Schedule: <span style={{color: "var(--color-primary)"}}>{selectedClass ? selectedClass.name : sectionId}</span>
              </div></>)}

            <div style={{display: "flex", gap: "0.35rem", flexWrap: "wrap"}}>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'ALL' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('ALL') }}>All Days</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Monday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Monday') }}>Mon</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Tuesday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Tuesday') }}>Tue</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Wednesday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Wednesday') }}>Wed</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Thursday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Thursday') }}>Thu</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Friday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Friday') }}>Fri</button>
              <button className={`btn-sm btn-secondary ${state.selectedDay === 'Saturday' ? 'active-filter' : ''}`} data-action="TimetableView.filterWeeklyDay" onClick={() => { filterWeeklyDay('Saturday') }}>Sat</button>
            </div>
          </div>

          <div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
            {isAdmin ? (<><button className="btn-sm btn-primary" data-action="TimetableView.openAddMasterModal" onClick={() => { openAddMasterModal() }}>
                <Icon name="plus" style={{width: "14px", height: "14px"}} /> Add Master Slot
              </button></>) : ''}
            <button className="btn-sm btn-secondary" data-action="TimetableView.exportToPDF" onClick={() => { exportToPDF() }} style={{color: "#DC2626", borderColor: "#FECACA"}}>
              <Icon name="download" style={{width: "14px", height: "14px"}} /> PDF
            </button>
            <button className="btn-sm btn-secondary" data-action="TimetableView.exportToWord" onClick={() => { exportToWord() }} style={{color: "#2563EB", borderColor: "#BFDBFE"}}>
              <Icon name="file-text" style={{width: "14px", height: "14px"}} /> Word
            </button>

            <button className={`btn-sm ${state.viewMode === 'grid' ? 'btn-primary' : 'btn-secondary'}`} data-action="TimetableView.setWeeklyViewMode" onClick={() => { setWeeklyViewMode('grid') }}>
              <Icon name="grid" style={{width: "14px", height: "14px"}} /> Grid
            </button>
            <button className={`btn-sm ${state.viewMode === 'list' ? 'btn-primary' : 'btn-secondary'}`} data-action="TimetableView.setWeeklyViewMode" onClick={() => { setWeeklyViewMode('list') }}>
              <Icon name="list" style={{width: "14px", height: "14px"}} /> List
            </button>
          </div>
        </div>
      </div>


      {filtered.length === 0 ? (<><div className="glass-panel" style={{padding: "3.5rem", textAlign: "center", color: "var(--color-text-muted)"}}>
          <Icon name="calendar-x" style={{width: "54px", height: "54px", strokeWidth: "1.5", marginBottom: "1rem", color: "#94A3B8"}} />
          <h3 style={{fontWeight: "700", color: "var(--color-navy-dark)"}}>No Timetable Slots Found</h3>
          <p style={{fontSize: "0.9rem", maxWidth: "400px", margin: "0.5rem auto 0 auto"}}>No timetable has been scheduled for your class yet.</p>
        </div></>) : state.viewMode === 'grid' ? renderTimetableGrid(filtered) : renderTimetableList(filtered)}</>);
  }

  function renderTimetableGrid(entries:DocumentFields[]) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const timeSlots = [
      { label: '09:00 AM – 10:00 AM', start: '09:00', end: '10:00' },
      { label: '10:00 AM – 11:00 AM', start: '10:00', end: '11:00' },
      { label: '11:00 AM – 12:00 PM', start: '11:00', end: '12:00' },
      { label: '12:00 PM – 01:00 PM', start: '12:00', end: '13:00' }
    ];

    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = state.timetablesData.faculty || [];

    return (<><div className="glass-panel" style={{padding: "0", overflow: "hidden", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"}}>
        <div className="table-responsive">
          <table className="data-table timetable-grid" style={{borderCollapse: "collapse", width: "100%", textAlign: "center"}}>
            <thead>
              <tr >
                <th style={{width: "150px", textAlign: "center"}}>TIME / DAY</th>
                {days.map(d => (<th key={d} style={{textAlign: "center"}}>{d.toUpperCase()}</th>))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map(slot => (<tr key={slot.start}>
                  <td >
                    {slot.label}
                  </td>
                  {days.map(day => {
                    const entry = entries.find(e => e.day && e.day.toLowerCase() === day.toLowerCase() && e.startTime === slot.start);
                    if (!entry) {
                      return (<td key={day} style={{height: "85px"}}>— Free —</td>);
                    }
                    const sub = subjects.find(s => s.id === entry.subjectId);
                    const fac = faculty.find(f => f.uid === entry.facultyId || f.id === entry.facultyId);
                    const isPractical = sub && (sub.type === 'PRACTICAL' || sub.name.toLowerCase().includes('lab'));
                    const roomLabel = isPractical ? `Lab ${entry.room || '—'}` : `Room ${entry.room || '—'}`;
                    const subjectName = isPractical && sub && !sub.name.toLowerCase().includes('lab') ? `${sub.name} Lab` : (sub ? sub.name : entry.subjectId);

                    return (<td key={day} style={{textAlign: "left", borderRadius: "6px", transition: "all 0.2s"}}>
                        <div style={{fontWeight: "800", fontSize: "0.85rem", color: "#1E40AF"}}>{subjectName}</div>
                        <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", marginTop: "0.4rem", display: "flex", alignItems: "center", gap: "0.25rem"}}>
                          <Icon name="user" style={{width: "12px", height: "12px"}} /> {fac ? fac.name : '—'}
                        </div>
                        <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", display: "flex", alignItems: "center", gap: "0.25rem"}}>
                          <Icon name="map-pin" style={{width: "12px", height: "12px"}} /> {roomLabel}
                        </div>
                      </td>);
                  })}
                </tr>))}
            </tbody>
          </table>
        </div>
      </div></>);
  }

  function renderTimetableList(entries:DocumentFields[]) {
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = state.timetablesData.faculty || [];

    return (<><div className="timetable-list-grid" style={{display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: "1rem"}}>
        {entries.map(t => {
          const sub = subjects.find(s => s.id === t.subjectId);
          const fac = faculty.find(f => f.uid === t.facultyId || f.id === t.facultyId);
          const isPractical = sub && (sub.type === 'PRACTICAL' || sub.name.toLowerCase().includes('lab'));
          const roomLabel = isPractical ? `Lab ${t.room || '—'}` : `Room ${t.room || '—'}`;
          const subjectName = isPractical && sub && !sub.name.toLowerCase().includes('lab') ? `${sub.name} Lab` : (sub ? sub.name : t.subjectId);

          return (<div key={t.id} className="glass-panel" style={{borderLeft: "4px solid #2563EB", transition: "transform 0.2s", boxShadow: "0 2px 4px rgba(0,0,0,0.05)"}}>
              <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem"}}>
                <span className="status-badge active" style={{fontWeight: "700"}}>{t.day}</span>
                <span style={{fontSize: "0.8rem", fontWeight: "700", color: "#2563EB"}}><Icon name="clock" style={{width: "12px", height: "12px", display: "inline"}} /> {t.startTime} – {t.endTime}</span>
              </div>
              <h4 style={{fontSize: "1.05rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>{subjectName}</h4>
              <p style={{fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "0.75rem"}}>Subject Code: <strong>{sub ? sub.code : '—'}</strong></p>

              <div style={{display: "flex", justifyContent: "space-between", fontSize: "0.8rem", borderTop: "1px solid #F1F5F9", paddingTop: "0.6rem"}}>
                <span><Icon name="user" style={{width: "14px", height: "14px", display: "inline"}} /> {fac ? fac.name : '—'}</span>
                <span><Icon name="map-pin" style={{width: "14px", height: "14px", display: "inline"}} /> {roomLabel}</span>
              </div>
            </div>);
        })}
      </div></>);
  }

  function handleWeeklySectionChange(secId:string) {
    state.selectedSection = secId;
    if(state.active)refresh();
  }

  function filterWeeklyDay(day:string) {
    state.selectedDay = day;
    if(state.active)refresh();
  }

  function setWeeklyViewMode(mode:string) {
    state.viewMode = mode;
    if(state.active)refresh();
  }

  // =========================================================================
  // EXPORT LOGIC
  // =========================================================================

  function exportToPDF() {
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const sectionId = state.selectedSection !== 'ALL' ? state.selectedSection : (classes[0] ? classes[0].id : 'CLS001');
    const selectedClass = classes.find(c => c.id === sectionId);
    const departmentName = selectedClass ? (departments.find(d => d.id === selectedClass.departmentId)?.name || selectedClass.department || 'Computer Science & Engineering') : 'Computer Science & Engineering';

    const rawTimetable = state.timetablesData.weekly || [];
    let filtered = rawTimetable.filter(t => (t.sectionId === sectionId || t.classId === sectionId) && t.status === 'ACTIVE');

    if(filtered.length === 0) {
      UIService.showToast("No timetable available for the selected section.", "warning");
      return;
    }

    const htmlContent = (<><div id="pdf-export-container" style={{padding: "20px", fontFamily: "'Inter', sans-serif", color: "#000", background: "#fff"}}>
        <div style={{textAlign: "center", marginBottom: "20px", borderBottom: "2px solid #000", paddingBottom: "10px"}}>
          <h1 style={{fontSize: "24px", fontWeight: "bold", margin: "0", textTransform: "uppercase"}}>POORNIMA GROUP OF COLLEGE</h1>
          <h2 style={{fontSize: "18px", margin: "5px 0"}}>WEEKLY CLASS TIMETABLE</h2>
        </div>
        <div style={{marginBottom: "20px", fontSize: "14px"}}>
          <div><strong>Department:</strong> {departmentName}</div>
          <div><strong>Program:</strong> B.Tech</div>
          <div><strong>Semester:</strong> {selectedClass ? selectedClass.semester : ''}</div>
          <div><strong>Section:</strong> {selectedClass ? selectedClass.name : ''}</div>
          <div><strong>Academic Year:</strong> {window.AcademicYear ? window.AcademicYear.resolve(selectedClass && selectedClass.academicYear, '2025-26') : (selectedClass && selectedClass.academicYear || '2025-26')}</div>
        </div>
        {getExportTableHtml(filtered)}
        <div style={{marginTop: "30px", fontSize: "10px", color: "#555", textAlign: "center"}}>
          Generated from CampusOne ERP | Generated On: {new Date().toLocaleString()}
        </div>
      </div></>);

    const container = document.createElement('div');
    const root=createRoot(container)
    flushSync(()=>root.render(htmlContent))
    document.body.appendChild(container);

    const opt = {
      margin:       0.5,
      filename:     `CampusOne_Timetable_${departmentName}_${selectedClass ? selectedClass.semester : ''}_${selectedClass ? selectedClass.name : ''}_${window.AcademicYear ? window.AcademicYear.normalize(window.AcademicYear.resolve(selectedClass && selectedClass.academicYear, '2025-26')) : '2025-26'}.pdf`.replace(/\\s+/g, '_'),
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'a4', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(container).save().finally(() => {
      root.unmount()
      document.body.removeChild(container);
    });
  }

  function exportToWord() {
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const sectionId = state.selectedSection !== 'ALL' ? state.selectedSection : (classes[0] ? classes[0].id : 'CLS001');
    const selectedClass = classes.find(c => c.id === sectionId);
    const departmentName = selectedClass ? (departments.find(d => d.id === selectedClass.departmentId)?.name || selectedClass.department || 'Computer Science & Engineering') : 'Computer Science & Engineering';

    const rawTimetable = state.timetablesData.weekly || [];
    let filtered = rawTimetable.filter(t => (t.sectionId === sectionId || t.classId === sectionId) && t.status === 'ACTIVE');

    if(filtered.length === 0) {
      UIService.showToast("No timetable available for the selected section.", "warning");
      return;
    }

    if(typeof docx === 'undefined') {
      UIService.showToast("DOCX library not loaded.", "danger");
      return;
    }

    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType } = docx;

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const timeSlots = [
      { label: '09:00 AM – 10:00 AM', start: '09:00' },
      { label: '10:00 AM – 11:00 AM', start: '10:00' },
      { label: '11:00 AM – 12:00 PM', start: '11:00' },
      { label: '12:00 PM – 01:00 PM', start: '12:00' }
    ];

    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = state.timetablesData.faculty || [];

    const tableRows = [];

    // Header Row
    const headerCells = [new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "TIME / DAY", bold: true })], alignment: AlignmentType.CENTER })] })];
    days.forEach(d => {
      headerCells.push(new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: d.toUpperCase(), bold: true })], alignment: AlignmentType.CENTER })] }));
    });
    tableRows.push(new TableRow({ children: headerCells }));

    // Data Rows
    timeSlots.forEach(slot => {
      const rowCells = [new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: slot.label, size: 20 })], alignment: AlignmentType.CENTER })] })];

      days.forEach(day => {
        const entry = filtered.find(e => e.day && e.day.toLowerCase() === day.toLowerCase() && e.startTime === slot.start);
        if (!entry) {
          rowCells.push(new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "— Free —", size: 20 })], alignment: AlignmentType.CENTER })] }));
        } else {
          const sub = subjects.find(s => s.id === entry.subjectId);
          const fac = faculty.find(f => f.id === entry.facultyId);
          const isPractical = sub && (sub.type === 'PRACTICAL' || sub.name.toLowerCase().includes('lab'));
          const roomLabel = isPractical ? `Lab ${entry.room || '—'}` : `Room ${entry.room || '—'}`;
          let subjectName = isPractical && sub && !sub.name.toLowerCase().includes('lab') ? `${sub.name} Lab` : (sub ? sub.name : entry.subjectId);
          if (isPractical) subjectName += " (Practical)";

          rowCells.push(new TableCell({
            children: [
              new Paragraph({ children: [new TextRun({ text: subjectName, bold: true, size: 22 })] }),
              new Paragraph({ children: [new TextRun({ text: sub ? sub.code : '', size: 18 })] }),
              new Paragraph({ children: [new TextRun({ text: fac ? fac.name : '—', size: 18 })] }),
              new Paragraph({ children: [new TextRun({ text: roomLabel, size: 18 })] })
            ]
          }));
        }
      });
      tableRows.push(new TableRow({ children: rowCells }));
    });

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({ children: [new TextRun({ text: "POORNIMA GROUP OF COLLEGE", bold: true, size: 32 })], alignment: AlignmentType.CENTER }),
          new Paragraph({ children: [new TextRun({ text: "WEEKLY CLASS TIMETABLE", bold: true, size: 28 })], alignment: AlignmentType.CENTER }),
          new Paragraph({ text: "" }),
          new Paragraph({ children: [new TextRun({ text: `Department: ${departmentName}`, size: 24 })] }),
          new Paragraph({ children: [new TextRun({ text: `Program: B.Tech`, size: 24 })] }),
          new Paragraph({ children: [new TextRun({ text: `Semester: ${selectedClass ? selectedClass.semester : ''}`, size: 24 })] }),
          new Paragraph({ children: [new TextRun({ text: `Section: ${selectedClass ? selectedClass.name : ''}`, size: 24 })] }),
          new Paragraph({ children: [new TextRun({ text: `Academic Year: ${window.AcademicYear ? window.AcademicYear.resolve(selectedClass && selectedClass.academicYear, '2025-26') : (selectedClass && selectedClass.academicYear || '2025-26')}`, size: 24 })] }),
          new Paragraph({ text: "" }),
          new Table({
            rows: tableRows,
            width: { size: 100, type: WidthType.PERCENTAGE },
          }),
          new Paragraph({ text: "" }),
          new Paragraph({ children: [new TextRun({ text: `Generated from CampusOne ERP | Generated On: ${new Date().toLocaleString()}`, size: 16 })], alignment: AlignmentType.CENTER })
        ]
      }]
    });

    Packer.toBlob(doc).then(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `CampusOne_Timetable_${departmentName}_${selectedClass ? selectedClass.semester : ''}_${selectedClass ? selectedClass.name : ''}_${window.AcademicYear ? window.AcademicYear.normalize(window.AcademicYear.resolve(selectedClass && selectedClass.academicYear, '2025-26')) : '2025-26'}.docx`.replace(/\\s+/g, '_');
      a.click();
      window.URL.revokeObjectURL(url);
    });
  }

  function getExportTableHtml(entries:DocumentFields[]) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const timeSlots = [
      { label: '09:00 AM – 10:00 AM', start: '09:00' },
      { label: '10:00 AM – 11:00 AM', start: '10:00' },
      { label: '11:00 AM – 12:00 PM', start: '11:00' },
      { label: '12:00 PM – 01:00 PM', start: '12:00' }
    ];

    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = state.timetablesData.faculty || [];

    return (<><table style={{width: "100%", borderCollapse: "collapse", border: "1px solid #000", textAlign: "center", fontSize: "12px"}}>
        <thead>
          <tr>
            <th style={{border: "1px solid #000", padding: "8px", background: "#f0f0f0"}}>TIME / DAY</th>
            {days.map(d => (<th key={d} style={{border: "1px solid #000", padding: "8px", background: "#f0f0f0"}}>{d.toUpperCase()}</th>))}
          </tr>
        </thead>
        <tbody>
          {timeSlots.map(slot=>(<tr key={slot.start}><td style={{border: "1px solid #000", padding: "8px"}}><strong>{slot.label}</strong></td>
          {days.map(day=>{
        const entry = entries.find(e => e.day && e.day.toLowerCase() === day.toLowerCase() && e.startTime === slot.start);
        if (!entry) {
          return (<td key={day} style={{border: "1px solid #000", padding: "8px", color: "#666"}}>— Free —</td>);
        } else {
          const sub = subjects.find(s => s.id === entry.subjectId);
          const fac = faculty.find(f => f.id === entry.facultyId);
          const isPractical = sub && (sub.type === 'PRACTICAL' || sub.name.toLowerCase().includes('lab'));
          const roomLabel = isPractical ? `Lab ${entry.room || '—'}` : `Room ${entry.room || '—'}`;
          let subjectName = isPractical && sub && !sub.name.toLowerCase().includes('lab') ? `${sub.name} Lab` : (sub ? sub.name : entry.subjectId);
          if (isPractical) subjectName = (<><strong>[Practical]</strong> {subjectName}</>);

          return (<td key={day} style={{border: "1px solid #000", padding: "8px", textAlign: "left"}}>
              <div style={{fontWeight: "bold"}}>{subjectName}</div>
              <div>{sub ? sub.code : ''}</div>
              <div style={{marginTop: "4px"}}>{fac ? fac.name : '—'}</div>
              <div>{roomLabel}</div>
            </td>);
        }
          })}
          </tr>))}
      </tbody></table></>);
  }
  function openAddMasterModal() {
    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = (state.timetablesData && state.timetablesData.faculty) || [];

    const modalHtml = (<><form id="add-master-slot-form" onSubmit={event => { event.preventDefault() }}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Day of Week *</label>
            <select id="master-tt-day" className="form-select" required>
              <option value="Monday">Monday</option>
              <option value="Tuesday">Tuesday</option>
              <option value="Wednesday">Wednesday</option>
              <option value="Thursday">Thursday</option>
              <option value="Friday">Friday</option>
              <option value="Saturday">Saturday</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Section / Class *</label>
            <select id="master-tt-section" className="form-select" required>
              {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Start Time *</label>
            <input type="time" id="master-tt-start" className="form-input" defaultValue="09:00" required />
          </div>
          <div className="form-group">
            <label className="form-label">End Time *</label>
            <input type="time" id="master-tt-end" className="form-input" defaultValue="10:00" required />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <select id="master-tt-subject" className="form-select" required>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Faculty Instructor *</label>
            <select id="master-tt-faculty" className="form-select" required>
              {faculty.map(f => (<option key={f.id} value={f.uid || ''}>{f.name}{!f.uid ? ' (Missing Auth UID)' : ''}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Room / Lecture Hall *</label>
            <input type="text" id="master-tt-room" className="form-input" defaultValue="301" placeholder="e.g. 301" required />
          </div>
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select id="master-tt-department" className="form-select" required>
              {departments.map(d => (<option key={d.id} value={d.id}>{d.name} ({d.code})</option>))}
            </select>
          </div>
        </div>
      </form></>);

    openReactModal(
      "Add Master Timetable Slot",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save to Master',
          className: 'btn-primary',
          onClick: async () => {
            const day = field('master-tt-day');
            const startTime = field('master-tt-start');
            const endTime = field('master-tt-end');
            const departmentId = field('master-tt-department');
            const sectionId = field('master-tt-section');
            const subjectId = field('master-tt-subject');
            const facultyId = field('master-tt-faculty');
            const room = field('master-tt-room');
            if (!facultyId) {
              UIService.showToast("Selected faculty lacks a verified Firebase UID mapping. Provision or reconcile the faculty profile first.", "danger");
              return;
            }

            try {
              if (window.MasterTimetableService) {
                // Fetch existing master for section
                const academicYear = window.AcademicYear ? window.AcademicYear.resolve(null, '2026-27') : '2026-27';
                let master = await window.MasterTimetableService.getMasterTimetable(sectionId, academicYear);

                if (!master) {
                  master = {
                    sectionId, academicYear, departmentId, semesterId: 'VI', slots: []
                  };
                }

                master.slots.push({
                  slotId: 'SLOT_' + Date.now(),
                  day, startTime, endTime, subjectId, facultyId, room, active: true
                });

                await window.MasterTimetableService.saveMasterTimetable(master);
              }

              // Fallback/Legacy saving to TimetableService as well so the grid reloads correctly
              await TimetableService.createTimetableEntry({
                day, startTime, endTime, departmentId, sectionId, subjectId, facultyId, room, status: 'ACTIVE'
              });

              UIService.showToast("Master Timetable slot added successfully.", "success");
              UIService.closeModal();
              state.loading = true;
              fetchData();
            } catch(e) {
              UIService.showToast("Failed to save slot: " + (e instanceof Error ? e.message : String(e)), "danger");
            }
          }
        }
      ]
    );
  }

  function openAddExceptionModal() {
    function toggleException(value:string){
      const panel=document.getElementById('exc-details-panel')
      if(panel)panel.hidden=value==='CANCEL'
    }

    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = (state.timetablesData && state.timetablesData.faculty) || [];

    const defaultDate = new Date().toISOString().split('T')[0];

    const modalHtml = (<><form id="add-exception-slot-form" onSubmit={event => { event.preventDefault() }}>
        <div className="glass-panel" style={{background: "#FFFBEB", borderLeft: "4px solid #F59E0B", padding: "1rem", marginBottom: "1rem", borderRadius: "4px"}}>
          <h4 style={{color: "#B45309", margin: "0 0 0.5rem 0", fontSize: "0.95rem"}}><Icon name="info" style={{width: "16px", height: "16px", display: "inline"}} /> Add Schedule Override</h4>
          <p style={{fontSize: "0.85rem", color: "#92400E", margin: "0"}}>Exceptions override the permanent timetable for a <strong>specific date</strong> without permanently altering the master schedule.</p>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Exception Date *</label>
            <input type="date" id="exc-date" className="form-input" defaultValue={defaultDate} required />
          </div>
          <div className="form-group">
            <label className="form-label">Section / Class *</label>
            <select id="exc-section" defaultValue="" className="form-select" required>
              <option value="" disabled>Select Section ▼</option>
              {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Original Master Slot ID (Optional / Advanced)</label>
          <input type="text" id="exc-original-id" className="form-input" placeholder="e.g. SLOT_12345 (Leave blank if not targeting a specific slot)" />
        </div>

        <div className="form-group">
          <label className="form-label">Exception Type *</label>
          <select id="exc-type" className="form-select" required data-action="toggleException" onChange={event => { toggleException(event.currentTarget.value) }}>
            <option value="MODIFY">Modify / Substitute Faculty / Change Room</option>
            <option value="CANCEL">Cancel Class (No Lecture)</option>
          </select>
        </div>

        <div id="exc-details-panel">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">New Subject (Optional)</label>
              <select id="exc-subject" className="form-select">
                <option value="">-- Keep Original Subject --</option>
                {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">New Faculty / Substitute (Optional)</label>
              <select id="exc-faculty" className="form-select">
                <option value="">-- Keep Original Faculty --</option>
                {faculty.map(f => (<option key={f.id} value={f.uid || ''}>{f.name}{!f.uid ? ' (Missing Auth UID)' : ''}</option>))}
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">New Room (Optional)</label>
              <input type="text" id="exc-room" className="form-input" placeholder="e.g. 405" />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">New Start Time (Optional)</label>
              <input type="time" id="exc-start" className="form-input" />
            </div>
            <div className="form-group">
              <label className="form-label">New End Time (Optional)</label>
              <input type="time" id="exc-end" className="form-input" />
            </div>
          </div>
        </div>
      </form></>);

    openReactModal(
      "Create Exception / Override",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Exception',
          className: 'btn-primary',
          onClick: async () => {
            const date = field('exc-date');
            const sectionId = field('exc-section');
            const type = field('exc-type');
            const originalId = field('exc-original-id') || null;

            const payload:DocumentFields = { date, sectionId, type, originalTimetableSlotId: originalId };

            if (type === 'MODIFY') {
              payload.newSubjectId = field('exc-subject') || null;
              payload.newFacultyId = field('exc-faculty') || null;
              payload.newRoom = field('exc-room') || null;
              payload.newStartTime = field('exc-start') || null;
              payload.newEndTime = field('exc-end') || null;
            }

            try {
              if (window.MasterTimetableService) {
                await window.MasterTimetableService.saveException(payload);
                UIService.showToast("Exception created successfully.", "success");
                UIService.closeModal();
                state.loading = true;
                fetchData();
              } else {
                UIService.showToast("MasterTimetableService is not available.", "danger");
              }
            } catch(e) {
              UIService.showToast("Failed to save exception: " + (e instanceof Error ? e.message : String(e)), "danger");
            }
          }
        }
      ]
    );
  }



  // =========================================================================
  // TAB 2: SCHEDULED SLOTS (DATA TABLE MANAGEMENT VIEW)
  // =========================================================================
  function renderScheduledSlotsTab(user:SessionUser) {
    const isAdmin = user.role === 'ADMIN';
    const stats = state.timetablesData.stats || { totalSlots: 0, activeSlots: 0, todaySlots: 0, thisWeekSlots: 0 };

    // Fetch Paginated & Filtered Data (already done in fetchData)
    const data = state.timetablesData.scheduledSlots || { items: [], totalRecords: 0, startIndex: 0, endIndex: 0, currentPage: 1, totalPages: 1 };

    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = state.timetablesData.faculty || [];

    const todayStr = new Date().toISOString().split('T')[0];
    const isTodayFilterActive = state.dateFilter === 'TODAY' || state.specificDate === todayStr;

    return (<><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem"}}>
        <div className="glass-panel" style={{padding: "1.25rem", borderLeft: "4px solid #2563EB", background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)"}}>
          <div style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Total Slots</div>
          <div style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", marginTop: "0.25rem"}}>{stats.totalSlots}</div>
        </div>

        <div className="glass-panel" style={{padding: "1.25rem", borderLeft: "4px solid #3B82F6", background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)"}}>
          <div style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Active Slots</div>
          <div style={{fontSize: "1.75rem", fontWeight: "800", color: "#1D4ED8", marginTop: "0.25rem"}}>{stats.activeSlots}</div>
        </div>

        <div className="glass-panel" style={{padding: "1.25rem", borderLeft: "4px solid #F59E0B", background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)"}}>
          <div style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>Today's Slots</div>
          <div style={{fontSize: "1.75rem", fontWeight: "800", color: "#B45309", marginTop: "0.25rem"}}>{stats.todaySlots}</div>
        </div>

        <div className="glass-panel" style={{padding: "1.25rem", borderLeft: "4px solid #8B5CF6", background: "linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)"}}>
          <div style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.5px"}}>This Week</div>
          <div style={{fontSize: "1.75rem", fontWeight: "800", color: "#6D28D9", marginTop: "0.25rem"}}>{stats.thisWeekSlots}</div>
        </div>
      </div>


      <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1rem"}}>
        <div>
          <h2 style={{fontSize: "1.25rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0"}}>SCHEDULED SLOTS</h2>
          <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", margin: "0.1rem 0 0 0"}}>View, search, filter, and manage all date-wise academic class schedules.</p>
        </div>

        {isAdmin ? (<><div style={{display: "flex", gap: "0.5rem", flexWrap: "wrap"}}>
            <button className="btn-primary" data-action="TimetableView.openAddExceptionModal" onClick={() => { openAddExceptionModal() }} style={{background: "#F59E0B", borderColor: "#F59E0B", color: "white"}}>
              <Icon name="alert-triangle" style={{width: "18px", height: "18px"}} /> Add Exception
            </button>
            <button className="btn-primary" data-action="TimetableView.openAddModal" onClick={() => { openAddModal() }} >
              <Icon name="plus-circle" style={{width: "18px", height: "18px"}} /> Add One-Off Slot
            </button>
          </div></>) : ''}
      </div>


      {isTodayFilterActive ? (<><div className="glass-panel" style={{marginBottom: "1.5rem", background: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)", border: "1px solid #93C5FD", padding: "1.25rem"}}>
          <div style={{display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem"}}>
            <h3 style={{fontSize: "1.05rem", fontWeight: "800", color: "#1E40AF", margin: "0", display: "flex", alignItems: "center", gap: "0.5rem"}}>
              <Icon name="sun" style={{color: "#F59E0B", width: "20px", height: "20px"}} /> Today's Scheduled Slots — {AcademicCalendarService.formatDate(todayStr, 'full')} ({AcademicCalendarService.getDayName(todayStr)})
            </h3>
            <span className="status-badge active" style={{background: "#2563EB", color: "white"}}>{data.totalRecords} Lecture{data.totalRecords !== 1 ? 's' : ''} Today</span>
          </div>
        </div></>) : ''}


      <div className="glass-panel" style={{marginBottom: "1.5rem", padding: "1.25rem", background: "#FFFFFF"}}>

        <div style={{display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center"}}>

          <div style={{flex: "2 1 220px", position: "relative", minWidth: "220px"}}>
            <Icon name="search" style={{position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)", width: "16px", height: "16px"}} />
            <input
              type="text"
              className="form-control"
              placeholder="🔍 Search scheduled slots..."
              defaultValue={state.searchQuery}
              data-action="TimetableView.handleSearch" onKeyUp={event => { handleSearch(event.currentTarget.value) }}

             />
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.dateFilter} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleDateFilterChange" onChange={event => { handleDateFilterChange(event.currentTarget.value) }}>
              <option value="ALL">Date: All</option>
              <option value="TODAY">Date: Today</option>
              <option value="THIS_WEEK">Date: This Week</option>
              <option value="THIS_MONTH">Date: This Month</option>
              <option value="SPECIFIC">Specific Date...</option>
              <option value="RANGE">Date Range...</option>
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedDay} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedDay', event.currentTarget.value) }}>
              <option value="ALL">Day: All</option>
              <option value="Monday">Mon</option>
              <option value="Tuesday">Tue</option>
              <option value="Wednesday">Wed</option>
              <option value="Thursday">Thu</option>
              <option value="Friday">Fri</option>
              <option value="Saturday">Sat</option>
              <option value="Sunday">Sun</option>
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedDepartment} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedDepartment', event.currentTarget.value) }}>
              <option value="ALL">Dept: All</option>
              {departments.map(d => (<option key={d.id} value={d.id}>{d.code || d.name}</option>))}
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedSection} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedSection', event.currentTarget.value) }}>
              <option value="ALL">Section: All</option>
              {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedFaculty} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedFaculty', event.currentTarget.value) }}>
              <option value="ALL">Faculty: All</option>
              {faculty.map(f => (<option key={f.id} value={f.uid || f.id}>{f.name}</option>))}
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedSubject} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedSubject', event.currentTarget.value) }}>
              <option value="ALL">Subject: All</option>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>


          <div style={{flex: "1 1 110px", minWidth: "110px"}}>
            <select value={state.selectedStatus} className="form-control" style={{fontSize: "0.85rem", fontWeight: "600", width: "100%"}} data-action="TimetableView.handleFilterChange" onChange={event => { handleFilterChange('selectedStatus', event.currentTarget.value) }}>
              <option value="ALL">Status: All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>


          <div style={{flex: "0 1 auto"}}>
            <button className="btn-secondary" data-action="TimetableView.clearFilters" onClick={() => { clearFilters() }} style={{padding: "0.5rem 0.75rem", fontSize: "0.85rem", height: "100%", color: "var(--color-danger)", borderColor: "#FECDD3", display: "flex", alignItems: "center", gap: "0.3rem"}}><Icon name="x-circle" style={{width: "14px", height: "14px"}} /> Clear</button>
          </div>
        </div>


        {(state.dateFilter === 'SPECIFIC' || state.dateFilter === 'RANGE') ? (<><div style={{display: "flex", flexWrap: "wrap", alignItems: "center", marginTop: "1rem", borderTop: "1px solid #E2E8F0", gap: "0.75rem"}}>
            {state.dateFilter === 'SPECIFIC' ? (<><div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
                <label style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Pick Date:</label>
                <input type="date" className="form-control" style={{width: "auto"}} defaultValue={state.specificDate} data-action="TimetableView.handleSpecificDateChange" onChange={event => { handleSpecificDateChange(event.currentTarget.value) }} />
              </div></>) : ''}

            {state.dateFilter === 'RANGE' ? (<><div style={{display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap"}}>
                <label style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>From:</label>
                <input type="date" className="form-control" style={{width: "auto"}} defaultValue={state.startDate} data-action="TimetableView.handleRangeChange" onChange={event => { handleRangeChange('startDate', event.currentTarget.value) }} />
                <label style={{fontSize: "0.8rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>To:</label>
                <input type="date" className="form-control" style={{width: "auto"}} defaultValue={state.endDate} data-action="TimetableView.handleRangeChange" onChange={event => { handleRangeChange('endDate', event.currentTarget.value) }} />
              </div></>) : ''}
          </div></>) : ''}
      </div>


      <div className="glass-panel" style={{padding: "0", overflow: "hidden", border: "1px solid var(--color-border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"}}>

        {state.loading ? (<><div style={{padding: "3rem", textAlign: "center"}}>
            <div className="spinner" style={{margin: "0 auto 1rem auto", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s linear infinite"}}></div>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem"}}>Loading scheduled slots data table...</p>
          </div></>) : data.items.length === 0 ? (<><div style={{padding: "3.5rem 1.5rem", textAlign: "center"}}>
            <Icon name="calendar-x" style={{width: "54px", height: "54px", strokeWidth: "1.5", marginBottom: "1rem", color: "#94A3B8"}} />
            <h3 style={{fontSize: "1.15rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0 0 0.5rem 0"}}>No Scheduled Slots Found</h3>
            <p style={{fontSize: "0.9rem", color: "var(--color-text-muted)", maxWidth: "400px", margin: "0 auto 1.25rem auto"}}>
              {hasActiveFilters() ? 'No timetable slots match your selected search criteria or filters.' : 'No scheduled slots are currently available in the system.'}
            </p>
            {hasActiveFilters() ? (<><button className="btn-secondary btn-sm" data-action="TimetableView.clearFilters" onClick={() => { clearFilters() }} >
                <Icon name="rotate-ccw" style={{width: "14px", height: "14px", display: "inline"}} /> Clear Filters
              </button></>) : isAdmin ? (<><button className="btn-primary btn-sm" data-action="TimetableView.openAddModal" onClick={() => { openAddModal() }} >
                <Icon name="plus-circle" style={{width: "14px", height: "14px", display: "inline"}} /> + Add Scheduled Slot
              </button></>) : ''}
          </div></>) : (<><div className="table-responsive">
            <table className="data-table" style={{width: "100%", borderCollapse: "collapse"}}>
              <thead>
                <tr >
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('date') }} title="Click to sort by Date">
                    Date {getSortIcon('date')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('day') }} title="Click to sort by Day">
                    Day {getSortIcon('day')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('time') }} title="Click to sort by Time">
                    Time {getSortIcon('time')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('subject') }} title="Click to sort by Subject">
                    Subject {getSortIcon('subject')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('faculty') }} title="Click to sort by Faculty">
                    Faculty {getSortIcon('faculty')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('department') }} title="Click to sort by Department">
                    Dept {getSortIcon('department')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('section') }} title="Click to sort by Section">
                    Section {getSortIcon('section')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('room') }} title="Click to sort by Room">
                    Room {getSortIcon('room')}
                  </th>
                  <th style={{cursor: "pointer"}} data-action="TimetableView.handleSort" onClick={() => { handleSort('status') }} title="Click to sort by Status">
                    Status {getSortIcon('status')}
                  </th>
                  <th style={{textAlign: "center"}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t:DocumentFields) => {
                  const sub = subjects.find(s => s.id === t.subjectId);
                  const fac = faculty.find(f => f.uid === t.facultyId || f.id === t.facultyId);
                  const cls = classes.find(c => c.id === t.sectionId || c.id === t.classId);
                  const dept = departments.find(d => d.id === t.departmentId || d.code === t.departmentId);

                  const formattedDate = AcademicCalendarService.formatDate(t.date);
                  const calculatedDay = AcademicCalendarService.getDayName(t.date) || t.day;

                  return (<tr key={t.id} style={{transition: "background 0.15s"}}>
                      <td style={{whiteSpace: "nowrap"}}>
                        <Icon name="calendar" style={{width: "14px", height: "14px", color: "#2563EB", display: "inline", marginRight: "4px"}} />
                        {formattedDate || t.date}
                      </td>
                      <td >
                        {calculatedDay}
                      </td>
                      <td style={{whiteSpace: "nowrap"}}>
                        <span className="status-badge active" style={{fontSize: "0.75rem", background: "#EFF6FF", color: "#1E40AF", border: "1px solid #BFDBFE", fontWeight: "700"}}>
                          <Icon name="clock" style={{width: "11px", height: "11px", display: "inline"}} /> {t.startTime} – {t.endTime}
                        </span>
                      </td>
                      <td >
                        {sub ? sub.name : t.subjectId}
                        <div style={{fontSize: "0.75rem", color: "var(--color-text-muted)", fontWeight: "500"}}>{sub ? sub.code : ''}</div>
                      </td>
                      <td >
                        {fac ? fac.name : t.facultyId}
                      </td>
                      <td >
                        {dept ? dept.code : (t.departmentId || 'CSE')}
                      </td>
                      <td >
                        {cls ? cls.name : (t.sectionId || 'CSE-A')}
                      </td>
                      <td style={{fontFamily: "monospace"}}>
                        {t.room || '301'}
                      </td>
                      <td style={{whiteSpace: "nowrap"}}>
                        {t.status === 'ACTIVE'
                          ? (<><span className="status-badge active" style={{fontWeight: "700", fontSize: "0.75rem"}}>Active</span></>)
                          : (<><span className="status-badge inactive" style={{fontWeight: "700", fontSize: "0.75rem", background: "#F1F5F9", color: "#64748B"}}>Inactive</span></>)}
                      </td>
                      <td style={{textAlign: "center", whiteSpace: "nowrap"}}>
                        {isAdmin ? (<><button className="btn-icon" title="Edit Scheduled Slot" aria-label="Edit Scheduled Slot" data-action="TimetableView.openEditModal" onClick={() => { openEditModal(t.id) }} style={{color: "#2563EB"}}>
                            <Icon name="edit-2" style={{width: "15px", height: "15px"}} />
                          </button>
                          <button className="btn-icon" title="Delete Scheduled Slot" aria-label="Delete Scheduled Slot" data-action="TimetableView.confirmDeleteModal" onClick={() => { confirmDeleteModal(t.id) }} style={{color: "var(--color-danger)", marginLeft: "4px"}}>
                            <Icon name="trash-2" style={{width: "15px", height: "15px"}} />
                          </button></>) : (<><span style={{fontSize: "0.75rem", color: "#94A3B8"}}>Read Only</span></>)}
                      </td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div>


          <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", padding: "1rem 1.25rem", background: "#F8FAFC", borderTop: "1px solid #E2E8F0", gap: "1rem"}}>
            <div style={{fontSize: "0.85rem", color: "var(--color-text-muted)", fontWeight: "600"}}>
              Showing <strong>{data.startIndex}–{data.endIndex}</strong> of <strong>{data.totalRecords}</strong> scheduled slots
            </div>

            <div style={{display: "flex", alignItems: "center", gap: "0.5rem"}}>
              <label style={{fontSize: "0.8rem", color: "var(--color-text-muted)", fontWeight: "600"}}>Rows per page:</label>
              <select value={state.pageSize} className="form-control" style={{width: "auto", padding: "0.2rem 0.5rem", fontSize: "0.8rem"}} data-action="TimetableView.setPageSize" onChange={event => { setPageSize(event.currentTarget.value) }}>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>

              <div style={{display: "flex", gap: "0.25rem", marginLeft: "0.5rem"}}>
                <button
                  className="btn-secondary btn-sm"
                  disabled={data.currentPage <= 1}
                  data-action="TimetableView.goToPage" onClick={() => { goToPage(data.currentPage - 1) }}

                >
                  ← Previous
                </button>

                {Array(data.totalPages).fill(0).map((_, idx) => {
                  const pNum = idx + 1;
                  return (<button key={pNum}
                      className={`btn-sm ${pNum === data.currentPage ? 'btn-primary' : 'btn-secondary'}`}
                      data-action="TimetableView.goToPage" onClick={() => { goToPage(pNum) }}

                    >
                      {pNum}
                    </button>);
                })}

                <button
                  className="btn-secondary btn-sm"
                  disabled={data.currentPage >= data.totalPages}
                  data-action="TimetableView.goToPage" onClick={() => { goToPage(data.currentPage + 1) }}
                  style={{padding: "0.3rem 0.6rem", fontSize: "0.8rem"}}
                >
                  Next →
                </button>
              </div>
            </div>
          </div></>)}
      </div></>);
  }

  // =========================================================================
  // SEARCH, FILTER, SORT & PAGINATION EVENT HANDLERS
  // =========================================================================
  function handleSearch(query:string) {
    state.searchQuery = query;
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function handleFilterChange(field:'selectedDay'|'selectedDepartment'|'selectedSection'|'selectedFaculty'|'selectedSubject'|'selectedStatus', val:string) {
    state[field] = val;
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function handleDateFilterChange(val:string) {
    state.dateFilter = val;
    if (val === 'TODAY') {
      state.specificDate = new Date().toISOString().split('T')[0];
    }
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function handleSpecificDateChange(val:string) {
    state.specificDate = val;
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function handleRangeChange(field:'startDate'|'endDate', val:string) {
    state[field] = val;
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function handleSort(field:string) {
    if (state.sortBy === field) {
      state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      state.sortBy = field;
      state.sortOrder = 'asc';
    }
    renderScheduledSlotsTabOnly();
  }

  function getSortIcon(field:string) {
    if (state.sortBy !== field) return (<><span style={{opacity: "0.3", fontSize: "0.75rem"}}>↕</span></>);
    return state.sortOrder === 'asc' ? `▲` : `▼`;
  }

  function goToPage(pageNum:number) {
    state.page = pageNum;
    renderScheduledSlotsTabOnly();
  }

  function setPageSize(size:string) {
    state.pageSize = parseInt(size, 10);
    state.page = 1;
    renderScheduledSlotsTabOnly();
  }

  function clearFilters() {
    state.searchQuery = '';
    state.dateFilter = 'ALL';
    state.specificDate = '';
    state.startDate = '';
    state.endDate = '';
    state.selectedDay = 'ALL';
    state.selectedDepartment = 'ALL';
    state.selectedSection = 'ALL';
    state.selectedFaculty = 'ALL';
    state.selectedSubject = 'ALL';
    state.selectedStatus = 'ALL';
    state.sortBy = 'date';
    state.sortOrder = 'asc';
    state.page = 1;
    state.loading = true;
    if(state.active)refresh();
    void fetchData();
  }

  function hasActiveFilters() {
    return state.searchQuery || state.dateFilter !== 'ALL' || state.selectedDay !== 'ALL' ||
           state.selectedDepartment !== 'ALL' || state.selectedSection !== 'ALL' ||
           state.selectedFaculty !== 'ALL' || state.selectedSubject !== 'ALL' ||
           state.selectedStatus !== 'ALL';
  }

  function renderScheduledSlotsTabOnly() {
    state.loading = true;
    if(state.active)refresh();
    void fetchData();
  }

  function openAddModal() {
    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = (state.timetablesData && state.timetablesData.faculty) || [];

    const defaultDate = new Date().toISOString().split('T')[0];
    const defaultDay = AcademicCalendarService.getDayName(defaultDate);

    const modalHtml = (<><form id="add-scheduled-slot-form" onSubmit={event => { event.preventDefault() }}>
        <SlotDate kind="add" initial={defaultDate} initialDay={defaultDay} />

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Start Time *</label>
            <input type="time" id="add-tt-start" className="form-input" defaultValue="09:00" required />
          </div>
          <div className="form-group">
            <label className="form-label">End Time *</label>
            <input type="time" id="add-tt-end" className="form-input" defaultValue="10:00" required />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select id="add-tt-department" defaultValue="" className="form-select" required>
              <option value="" disabled>Select Department ▼</option>
              {departments.map(d => (<option key={d.id} value={d.id}>{d.name} ({d.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Section / Class *</label>
            <select id="add-tt-section" defaultValue="" className="form-select" required>
              <option value="" disabled>Select Section ▼</option>
              {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <select id="add-tt-subject" defaultValue="" className="form-select" required>
              <option value="" disabled>Select Subject ▼</option>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Faculty Instructor *</label>
            <select id="add-tt-faculty" defaultValue="" className="form-select" required>
              <option value="" disabled>Select Faculty ▼</option>
              {faculty.map(f => (<option key={f.id} value={f.uid || ''}>{f.name}{!f.uid ? ' (Missing Auth UID)' : ''}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Room / Lecture Hall *</label>
            <input type="text" id="add-tt-room" className="form-input" defaultValue="301" placeholder="e.g. 301" required />
          </div>
          <div className="form-group">
            <label className="form-label">Status *</label>
            <select id="add-tt-status" className="form-select" required>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </form></>);

    openReactModal(
      "Add Scheduled Slot",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Add Scheduled Slot',
          className: 'btn-primary',
          onClick: () => processSaveSlot('add')
        }
      ]
    );

    // Trigger initial calendar status evaluation

  }

  /**
   * OPEN EDIT SCHEDULED SLOT MODAL
   */
  async function openEditModal(id:string) {
    const entry = await TimetableService.getTimetableById(id);
    if (!entry) {
      UIService.showToast("Scheduled slot not found.", "danger");
      return;
    }

    const departments = (state.timetablesData && state.timetablesData.departments) || [];
    const classes = (state.timetablesData && state.timetablesData.classes) || [];
    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = (state.timetablesData && state.timetablesData.faculty) || [];

    const slotDate = entry.date || new Date().toISOString().split('T')[0];
    const slotDay = AcademicCalendarService.getDayName(slotDate) || entry.day;

    const modalHtml = (<><form id="edit-scheduled-slot-form" onSubmit={event => { event.preventDefault() }}>
        <SlotDate kind="edit" initial={slotDate} initialDay={slotDay} />

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Start Time *</label>
            <input type="time" id="edit-tt-start" className="form-input" defaultValue={entry.startTime} required />
          </div>
          <div className="form-group">
            <label className="form-label">End Time *</label>
            <input type="time" id="edit-tt-end" className="form-input" defaultValue={entry.endTime} required />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Department *</label>
            <select id="edit-tt-department" defaultValue={entry.departmentId} className="form-select" required>
              {departments.map(d => (<option key={d.id} value={d.id}>{d.name} ({d.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Section / Class *</label>
            <select id="edit-tt-section" defaultValue={entry.sectionId} className="form-select" required>
              {classes.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Subject *</label>
            <select id="edit-tt-subject" defaultValue={entry.subjectId} className="form-select" required>
              {subjects.map(s => (<option key={s.id} value={s.id}>{s.name} ({s.code})</option>))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Faculty Instructor *</label>
            <select id="edit-tt-faculty" defaultValue={(faculty.find(f => f.uid === entry.facultyId || f.id === entry.facultyId)?.uid) || entry.facultyId} className="form-select" required>
              {faculty.map(f => (<option key={f.id} value={f.uid || ''}>{f.name}{!f.uid ? ' (Missing Auth UID)' : ''}</option>))}
            </select>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label">Room / Lecture Hall *</label>
            <input type="text" id="edit-tt-room" className="form-input" defaultValue={entry.room || '301'} required />
          </div>
          <div className="form-group">
            <label className="form-label">Status *</label>
            <select id="edit-tt-status" defaultValue={entry.status} className="form-select" required>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
      </form></>);

    openReactModal(
      "EDIT SCHEDULED SLOT",
      modalHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Save Changes',
          className: 'btn-primary',
          onClick: () => processSaveSlot('edit', id)
        }
      ]
    );

    // Trigger initial calendar status evaluation for prefilled date

  }

  /**
   * Process Save / Update Slot with Calendar Warnings Interruption
   */
  async function processSaveSlot(formType:string, editId:string|null = null) {
    const date = field(`${formType}-tt-date`);
    const startTime = field(`${formType}-tt-start`);
    const endTime = field(`${formType}-tt-end`);
    const departmentId = field(`${formType}-tt-department`);
    const sectionId = field(`${formType}-tt-section`);
    const subjectId = field(`${formType}-tt-subject`);
    const facultyId = field(`${formType}-tt-faculty`);
    const room = field(`${formType}-tt-room`);
    const status = field(`${formType}-tt-status`);
    if (!facultyId) {
      UIService.showToast("Selected faculty lacks a verified Firebase UID mapping. Provision or reconcile the faculty profile first.", "danger");
      return;
    }

    const user = authService.getCurrentUser();
    const role = user ? user.role : 'ADMIN';
    const statusObj = AcademicCalendarService.getDateStatus(date, role);

    const executeSave = async () => {
      try {
        if (formType === 'add') {
          await TimetableService.createTimetableEntry({
            date, startTime, endTime, departmentId, sectionId, subjectId, facultyId, room, status
          });
          UIService.showToast("Scheduled slot created successfully.", "success");
        } else {
          if(!editId)return
          await TimetableService.updateTimetableEntry(editId, {
            date, startTime, endTime, departmentId, sectionId, subjectId, facultyId, room, status
          });
          UIService.showToast("Scheduled slot updated successfully.", "success");
        }
        UIService.closeModal();
        renderScheduledSlotsTabOnly();
      } catch (err) {
        UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
      }
    };

    // 1. HOLIDAY INTERRUPTION WARNING
    if (statusObj.status === 'COLLEGE_HOLIDAY') {
      showHolidayWarningModal(date, statusObj.holidayName, executeSave);
      return;
    }

    // 2. WEEKLY OFF INTERRUPTION WARNING
    if (statusObj.status === 'WEEKLY_OFF') {
      showWeeklyOffWarningModal(date, statusObj.applicableTo, executeSave);
      return;
    }

    // Direct save if working day or special working day
    await executeSave();
  }

  /**
   * COLLEGE HOLIDAY WARNING DIALOG
   */
  function showHolidayWarningModal(dateStr:string, holidayName:string, onProceed:()=>Promise<void>) {
    const formattedDate = AcademicCalendarService.formatDate(dateStr, 'full');
    const dayName = AcademicCalendarService.getDayName(dateStr);

    const dialogHtml = (<><div style={{textAlign: "center", padding: "1rem 0.5rem"}}>
        <div style={{width: "56px", height: "56px", borderRadius: "50%", background: "#FEF3C7", color: "#D97706", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
          <Icon name="alert-triangle" style={{width: "28px", height: "28px"}} />
        </div>
        <h3 style={{fontSize: "1.25rem", fontWeight: "800", color: "#92400E", margin: "0 0 0.5rem 0"}}>COLLEGE HOLIDAY</h3>
        <p style={{fontSize: "0.95rem", color: "#475569", margin: "0 0 1rem 0"}}>
          <strong>{formattedDate} ({dayName})</strong> is marked as an official college holiday (<strong>{holidayName}</strong>).
        </p>
        <p style={{fontSize: "0.88rem", color: "#64748B"}}>
          Do you still want to create a scheduled slot for this holiday date?
        </p>
      </div></>);

    openReactModal(
      "Holiday Schedule Notice",
      dialogHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Continue', className: 'btn-primary', onClick: () => { UIService.closeModal(); onProceed(); } }
      ]
    );
  }

  /**
   * WEEKLY OFF WARNING DIALOG
   */
  function showWeeklyOffWarningModal(dateStr:string, applicableTo:string|undefined, onProceed:()=>Promise<void>) {
    const formattedDate = AcademicCalendarService.formatDate(dateStr, 'full');
    const dayName = AcademicCalendarService.getDayName(dateStr);

    const dialogHtml = (<><div style={{textAlign: "center", padding: "1rem 0.5rem"}}>
        <div style={{width: "56px", height: "56px", borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
          <Icon name="calendar-off" style={{width: "28px", height: "28px"}} />
        </div>
        <h3 style={{fontSize: "1.25rem", fontWeight: "800", color: "#991B1B", margin: "0 0 0.5rem 0"}}>WEEKLY OFF</h3>
        <p style={{fontSize: "0.95rem", color: "#475569", margin: "0 0 0.75rem 0"}}>
          This date is configured as a weekly off.
        </p>
        <div style={{background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "0.75rem", borderRadius: "8px", textAlign: "left", fontSize: "0.88rem", marginBottom: "1rem"}}>
          <div><strong>Date:</strong> {formattedDate}</div>
          <div><strong>Day:</strong> {dayName}</div>
          <div><strong>Applicable To:</strong> {applicableTo}</div>
        </div>
      </div></>);

    openReactModal(
      "Weekly Off Notice",
      dialogHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        { text: 'Continue if authorized', className: 'btn-primary', onClick: () => { UIService.closeModal(); onProceed(); } }
      ]
    );
  }

  /**
   * DELETE SCHEDULED SLOT CONFIRMATION MODAL
   */
  async function confirmDeleteModal(id:string) {
    const entry = await TimetableService.getTimetableById(id);
    if (!entry) return;

    const subjects = (state.timetablesData && state.timetablesData.subjects) || [];
    const faculty = (state.timetablesData && state.timetablesData.faculty) || [];
    const classes = (state.timetablesData && state.timetablesData.classes) || [];

    const sub = subjects.find(s => s.id === entry.subjectId);
    const fac = faculty.find(f => f.id === entry.facultyId);
    const cls = classes.find(c => c.id === entry.sectionId);

    const formattedDate = AcademicCalendarService.formatDate(entry.date);
    const calculatedDay = AcademicCalendarService.getDayName(entry.date) || entry.day;

    const dialogHtml = (<><div style={{padding: "0.5rem 0"}}>
        <h3 style={{fontSize: "1.1rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 1rem 0"}}>Delete Scheduled Slot?</h3>

        <div style={{background: "#F8FAFC", border: "1px solid #E2E8F0", padding: "1rem", borderRadius: "8px", fontSize: "0.88rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem 1rem", marginBottom: "1.25rem"}}>
          <div><strong style={{color: "var(--color-text-muted)"}}>Date:</strong> {formattedDate || entry.date}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Day:</strong> {calculatedDay}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Time:</strong> {entry.startTime} – {entry.endTime}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Subject:</strong> {sub ? sub.name : entry.subjectId}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Faculty:</strong> {fac ? fac.name : entry.facultyId}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Section:</strong> {cls ? cls.name : entry.sectionId}</div>
          <div><strong style={{color: "var(--color-text-muted)"}}>Room:</strong> {entry.room || '301'}</div>
        </div>

        <p style={{fontSize: "0.85rem", color: "var(--color-danger)", margin: "0", fontWeight: "600"}}>
          ⚠ This action will permanently remove this slot from the timetable.
        </p>
      </div></>);

    openReactModal(
      "Confirm Delete Slot",
      dialogHtml,
      [
        { text: 'Cancel', className: 'btn-secondary', onClick: () => UIService.closeModal() },
        {
          text: 'Delete',
          className: 'btn-primary',
          onClick: async () => {
            try {
              await TimetableService.deleteTimetableEntry(id);
              UIService.showToast("Scheduled slot deleted successfully.", "info");
              UIService.closeModal();
              renderScheduledSlotsTabOnly();
            } catch (err) {
              UIService.showToast((err instanceof Error ? err.message : String(err)), "danger");
            }
          }
        }
      ]
    );
  }
    const user = authService.getCurrentUser();
    if (!user) return (<><div>Please log in.</div></>);


    if (state.loading) {
      return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
          <div>
            <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0", display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="calendar" style={{color: "var(--color-primary)", width: "28px", height: "28px"}} /> TIMETABLE
            </h1>
            <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
              Manage and organize academic classes and scheduled sessions efficiently.
            </p>
          </div>
        </div>
        <div className="glass-panel" style={{padding: "3rem", textAlign: "center"}}>
          <div style={{display: "inline-block", width: "36px", height: "36px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 1s infinite linear"}}></div>
          <p style={{marginTop: "1rem", color: "var(--color-text-muted)"}}>Loading timetable data...</p>
        </div></>);
    }

    if (state.error) {
      return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
          <div>
            <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0", display: "flex", alignItems: "center", gap: "0.6rem"}}>
              <Icon name="calendar" style={{color: "var(--color-primary)", width: "28px", height: "28px"}} /> TIMETABLE
            </h1>
          </div>
        </div>
        <div className="glass-panel" style={{padding: "3rem", textAlign: "center", color: "var(--color-danger)"}}>
          <Icon name="alert-circle" style={{width: "48px", height: "48px", marginBottom: "1rem", color: "var(--color-danger)"}} />
          <p>{state.error}</p>
          <button className="btn-primary" style={{marginTop: "1rem", marginLeft: "auto", marginRight: "auto"}} data-action="TimetableView.retry" onClick={() => { retry(); }}>Try Again</button>
        </div></>);
    }

    return (<><div className="page-header" style={{display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0", display: "flex", alignItems: "center", gap: "0.6rem"}}>
            <Icon name="calendar" style={{color: "var(--color-primary)", width: "28px", height: "28px"}} /> TIMETABLE
          </h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.9rem", margin: "0"}}>
            Manage and organize academic classes and scheduled sessions efficiently.
          </p>
        </div>


        <div style={{display: "flex", background: "#E2E8F0", padding: "0.25rem", borderRadius: "10px", gap: "0.25rem"}}>
          <button
            id="tab-btn-weekly"
            className={`btn ${state.activeTab === 'weekly' ? 'btn-primary' : 'btn-secondary'}`}
            data-action="TimetableView.setActiveTab" onClick={() => { setActiveTab('weekly') }}
            style={{display: "flex", alignItems: "center", gap: "0.4rem", ...(state.activeTab==="weekly"?{boxShadow:"0 2px 4px rgba(0,0,0,0.1)"}:{background:"transparent",color:"#475569",border:"none"})}}
          >
            <Icon name="grid" style={{width: "16px", height: "16px"}} /> Weekly Timetable
          </button>

          <button
            id="tab-btn-scheduled"
            className={`btn ${state.activeTab === 'scheduled' ? 'btn-primary' : 'btn-secondary'}`}
            data-action="TimetableView.setActiveTab" onClick={() => { setActiveTab('scheduled') }}
            style={{display: "flex", alignItems: "center", gap: "0.4rem", ...(state.activeTab==="scheduled"?{boxShadow:"0 2px 4px rgba(0,0,0,0.1)"}:{background:"transparent",color:"#475569",border:"none"})}}
          >
            <Icon name="table" style={{width: "16px", height: "16px"}} /> Scheduled Slots
          </button>
        </div>
      </div>


      <div id="timetable-tab-content">
        {state.activeTab === 'weekly' ? renderWeeklyTab(user) : renderScheduledSlotsTab(user)}
      </div></>);
}
function SlotDate({kind,initial,initialDay}:{kind:string,initial:string,initialDay:string}){
  const [dateStr,changeDate]=useState(initial)
  const dayName=dateStr ? dateStr===initial?initialDay:AcademicCalendarService.getDayName(dateStr) : ''
  let badgeHtml:React.ReactNode=null
  if(dateStr){
    const user = authService.getCurrentUser();
    const role = user ? user.role : 'ADMIN';
    const statusObj = AcademicCalendarService.getDateStatus(dateStr, role);
      if (statusObj.status === 'WORKING_DAY') {
        badgeHtml = (<><span className="status-badge active" style={{background: "#D1FAE5", color: "#065F46", fontWeight: "700", padding: "0.35rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem"}}><Icon name="check-circle" style={{width: "14px", height: "14px"}} /> ✓ Working Day</span></>);
      } else if (statusObj.status === 'COLLEGE_HOLIDAY') {
        badgeHtml = (<><span className="status-badge" style={{background: "#FEF3C7", color: "#92400E", fontWeight: "700", padding: "0.35rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem"}}><Icon name="alert-triangle" style={{width: "14px", height: "14px"}} /> 🟠 College Holiday: {statusObj.holidayName}</span></>);
      } else if (statusObj.status === 'WEEKLY_OFF') {
        badgeHtml = (<><span className="status-badge" style={{background: "#FEE2E2", color: "#991B1B", fontWeight: "700", padding: "0.35rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem"}}><Icon name="calendar-off" style={{width: "14px", height: "14px"}} /> 🔴 Weekly Off ({statusObj.applicableTo})</span></>);
      } else if (statusObj.status === 'SPECIAL_WORKING_DAY') {
        badgeHtml = (<><span className="status-badge" style={{background: "#F3E8FF", color: "#6B21A8", fontWeight: "700", padding: "0.35rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem"}}><Icon name="sparkles" style={{width: "14px", height: "14px"}} /> 🟣 Special Working Day</span></>);
      } else if (statusObj.status === 'EXAM_DAY') {
        badgeHtml = (<><span className="status-badge" style={{background: "#DBEAFE", color: "#1E40AF", fontWeight: "700", padding: "0.35rem 0.75rem", fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem"}}><Icon name="book-open" style={{width: "14px", height: "14px"}} /> 🔵 Exam Day</span></>);
      }
  }
  return (<><div className="form-grid-2">
    <div className="form-group"><label className="form-label">Date *</label>
      <input type="date" id={`${kind}-tt-date`} className="form-input" value={dateStr} required data-action="changeDate" onChange={event => { changeDate(event.currentTarget.value) }} />
    </div>
    <div className="form-group"><label className="form-label">Day (Auto Calculated)</label>
      <input type="text" id={`${kind}-tt-day`} className="form-input" value={dayName} readOnly style={{...(kind==="add"?{backgroundColor:"var(--color-bg-main)",fontWeight:600}:{background:"#F1F5F9",fontWeight:700})}} />
    </div>
  </div>
  <div id={`${kind}-tt-calendar-status`} style={{marginBottom: "1rem"}}>{badgeHtml}</div></>)
}


type WordPart = new (options:Record<string,unknown>)=>object
declare const docx:{
  Document:WordPart; Paragraph:WordPart; TextRun:WordPart; Table:WordPart; TableRow:WordPart; TableCell:WordPart
  Packer:{toBlob(document:object):Promise<Blob>}; WidthType:{PERCENTAGE:string}; AlignmentType:{CENTER:string}
}
declare function html2pdf():{set(options:Record<string,unknown>):{from(container:HTMLElement):{save():Promise<void>}}}
