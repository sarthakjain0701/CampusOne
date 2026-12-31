import { useLayoutEffect,useReducer,useState } from 'react'
import { Icon } from '../ui/Icon'
import { field } from './Catalog'

export function ReportsView(){
  const [,refresh]=useReducer(n=>n+1,0)
  const [state]=useState(()=>({
    mode:'idle',reportData:null as DocumentFields|null,studentReportData:null as DocumentFields|null,
    page:1,pageSize:20,reportType:'attendance',filters:{},active:false,
    chartInstance:null as {destroy():void}|null,distChartInstance:null as {destroy():void}|null,
    years:[] as string[],depts:[] as DocumentFields[],sems:[] as number[],sections:[] as DocumentFields[],subjects:[] as DocumentFields[],
    dept:'',semester:'',section:'',subject:'',filterRequest:0,request:0
  }))
  useLayoutEffect(()=>{
    let cancelled=false
    state.active=true
    queueMicrotask(async()=>{
      const actor=authService.getCurrentUser()
      if(!actor || cancelled)return
      try {
        const [years,depts]=await Promise.all([ReportService.getAcademicYears(actor),ReportService.getDepartments(actor)])
        if(cancelled)return
        state.years=years.map(String)
        state.depts=depts
        refresh()
        if(AuthorizationService.isAcademicStaff(actor) && depts.length)await onFilterChange('dept',depts[0].name)
      } catch (err) {
        if(cancelled)return
        state.mode='error'
        state.reportData={error: err instanceof Error ? err.message : 'Unable to load report filters from Firestore.', errorType:'QUERY_FAILED'}
        refresh()
      }
    })
    return ()=>{cancelled=true;state.active=false}
  },[state])
  useLayoutEffect(()=>{
    if(state.mode==='results')_initCharts()
    return ()=>{
      state.chartInstance?.destroy()
      state.distChartInstance?.destroy()
      state.chartInstance=state.distChartInstance=null
    }
  },[state.mode,state.reportData,state.page])
  async function onFilterChange(level:string,value:string){
    const actor=authService.getCurrentUser()
    if(!actor)return
    const request=++state.filterRequest
    const faculty=AuthorizationService.isAcademicStaff(actor)
    if(level==='dept')state.dept=value
    if(level==='year'||level==='dept'){
      state.semester=state.section=state.subject=''
      state.sems=[];state.sections=[];state.subjects=[]
      refresh()
      if(!state.dept)return
      const rows=await ReportService.getSemesters(actor,state.dept)
      if(!state.active||request!==state.filterRequest)return
      state.sems=rows
      if(faculty&&rows.length===1)await onFilterChange('semester',String(rows[0]))
    }else if(level==='semester'){
      state.semester=value
      state.section=state.subject=''
      state.sections=[];state.subjects=[]
      refresh()
      if(!value||!state.dept)return
      const rows=await ReportService.getSections(actor,state.dept,Number(value))
      if(!state.active||request!==state.filterRequest)return
      state.sections=rows
      if(faculty&&rows.length===1)await onFilterChange('section',rows[0].id)
    }else if(level==='section'){
      state.section=value
      state.subject=''
      state.subjects=[]
      refresh()
      if(!value)return
      const rows=await ReportService.getSubjectsForClass(actor,value)
      if(!state.active||request!==state.filterRequest)return
      state.subjects=rows.filter((row):row is DocumentFields=>!!row)
      if(faculty&&state.subjects.length===1)state.subject=state.subjects[0].id
    }else state.subject=value
    if(state.active)refresh()
  }
  function onReportTypeChange(value:string){state.reportType=value;refresh()}
  function clearFilters(){
    state.request++;state.filterRequest++
    state.mode='idle';state.reportData=state.studentReportData=null;state.page=1
    state.reportType='attendance'
    state.semester=state.section=state.subject=''
    state.sems=[];state.sections=[];state.subjects=[]
    for(const id of ['rpt-year','rpt-date-from','rpt-date-to','rpt-reg-search']){
      const el=document.getElementById(id)
      if(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)el.value=''
    }
    refresh()
  }
  function setQuickDate(range:string) {
    const fromEl = document.querySelector<HTMLInputElement>('#rpt-date-from');
    const toEl   = document.querySelector<HTMLInputElement>('#rpt-date-to');
    if (!fromEl || !toEl) return;
    const now = new Date();
    const toStr = now.toISOString().split('T')[0];
    if (range === 'clear') { fromEl.value = ''; toEl.value = ''; return; }
    if (range === 'week')  { const d = new Date(now); d.setDate(now.getDate() - 7); fromEl.value = d.toISOString().split('T')[0]; toEl.value = toStr; }
    if (range === 'month') { const d = new Date(now.getFullYear(), now.getMonth(), 1); fromEl.value = d.toISOString().split('T')[0]; toEl.value = toStr; }
  }

  /* ── STUDENT SEARCH ── */

  async function searchStudent() {
    const user = authService.getCurrentUser();
    if(!user)return;
    const regNo = field('rpt-reg-search') || '';
    if (!regNo.trim()) { UIService.showToast('Please enter a Registration Number.', 'warning'); return; }

    const request=++state.request
    const found = await ReportService.searchStudentByRegNo(regNo, user);
    if(!state.active || request!==state.request)return
    if (found.error || !found.student) {
      state.mode = 'error'; state.reportData = { error: found.error }; state.studentReportData = null;
      if(state.active)refresh(); return;
    }

    const report = await ReportService.generateStudentReport(found.student.id, user);
    if(!state.active || request!==state.request)return
    state.mode = 'student-results'; state.studentReportData = report; state.reportData = null;
    if(state.active)refresh();
  }

  /* ── GENERATE REPORT ── */

  function generateReport() {
    const user = authService.getCurrentUser();
    if(!user)return;
    const filters = _collectFilters();
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      UIService.showToast('Date From cannot be after Date To.', 'error'); return;
    }
    state.mode = 'loading'; state.reportData = null; state.page = 1;
    if(state.active)refresh();

    const low = state.reportType === 'low-attendance';
    const threshold = Number(field('rpt-threshold')) || 75;
    const request=++state.request
    setTimeout(async () => {
      if(!state.active || request!==state.request)return
      let result;
      try {
        result = low
          ? await ReportService.generateLowAttendanceReport(filters, threshold, user)
          : await ReportService.generateAttendanceReport(filters, user);
      } catch (error) {
        console.error('Report generation failed', error);
        result = { error: 'Unable to generate report. Please try again.' };
      }
      if(!state.active || request!==state.request)return
      if (result.error) {
        state.mode = 'error'; state.reportData = { error: result.error, errorType: result.errorType };
      } else {
        state.mode = 'results'; state.reportData = result; state.filters = filters;
      }
      if(state.active)refresh();


    }, 80);
  }

  function _collectFilters() {
    const v=field;
    return { academicYear: v('rpt-year'), department: v('rpt-dept'), classId: v('rpt-section'), subjectId: v('rpt-subject'), dateFrom: v('rpt-date-from'), dateTo: v('rpt-date-to') };
  }

  function changePage(delta:number) {
    if (!state.reportData || !state.reportData.rows) return;
    const total = Math.ceil(state.reportData.rows.length / state.pageSize);
    state.page = Math.max(1, Math.min(state.page + delta, total));
    if(state.active)refresh();


  }

  /* ── EXPORT ── */

  function exportCSV() {
    if (!state.reportData || !state.reportData.rows) {
      UIService.showToast('Generate a report first before exporting.', 'warning'); return;
    }
    ReportService.exportReportCSV(state.reportData, state.reportData.meta);
  }

  /* ── RENDER HELPERS ── */
  function _renderResultsArea() {
    const { mode, reportData, studentReportData, page, pageSize } = state;

    if (mode === 'idle') return (<><div className="card" style={{padding: "3rem 2rem", textAlign: "center", border: "2px dashed #E2E8F0", background: "#FAFBFF"}}>
        <div style={{width: "56px", height: "56px", background: "#EFF6FF", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
          <Icon name="bar-chart-2" style={{width: "28px", height: "28px", color: "#2563EB"}} />
        </div>
        <h3 style={{fontSize: "1.05rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0 0 0.35rem 0"}}>No Report Generated Yet</h3>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.875rem", margin: "0"}}>
          Search by Registration Number or select filters above, then click <strong>Generate Report</strong>.
        </p>
      </div></>);

    if (mode === 'loading') return (<><div className="card" style={{padding: "3rem 2rem", textAlign: "center"}}>
        <div style={{width: "40px", height: "40px", border: "3px solid #E2E8F0", borderTopColor: "#2563EB", borderRadius: "50%", animation: "spin 0.9s linear infinite", margin: "0 auto 1rem auto"}}></div>
        <p style={{color: "var(--color-text-muted)", fontSize: "0.95rem", margin: "0", fontWeight: "600"}}>Generating report…</p>
      </div></>);

    if (mode === 'error' || (reportData && reportData.error)) {
      const msg = (reportData && reportData.error) || 'An error occurred.';
      const eType = reportData && reportData.errorType;
      const heading = eType === 'PERMISSION_DENIED' ? 'Access Denied' : eType === 'QUERY_FAILED' ? 'Report Query Failed' : 'No Data Found';
      return (<><div className="card" style={{padding: "2.5rem 2rem", textAlign: "center", border: "1px solid #FECACA"}}>
          <div style={{width: "48px", height: "48px", background: "#FEE2E2", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem auto"}}>
            <Icon name="alert-circle" style={{width: "24px", height: "24px", color: "#DC2626"}} />
          </div>
          <h3 style={{color: "#991B1B", fontSize: "1rem", fontWeight: "700", margin: "0 0 0.4rem 0"}}>{heading}</h3>
          <p style={{color: "#6B7280", fontSize: "0.875rem", margin: "0 0 0.5rem 0"}}>{msg}</p>
          {eType === 'PERMISSION_DENIED' || eType === 'QUERY_FAILED' ? null : (
            <p style={{color: "#94A3B8", fontSize: "0.8rem", margin: "0"}}>Try adjusting: Department, Semester, Section, Subject, or Date Range.</p>
          )}
        </div></>);
    }

    if (mode === 'student-results' && studentReportData && !studentReportData.error) {
      return _renderStudentReport(studentReportData);
    }

    if (mode === 'results' && reportData && !reportData.error) {
      return _renderGroupReport(reportData, page, pageSize);
    }

    return '';
  }

  function _renderStudentReport(data:DocumentFields) {
    const { student, rows, overall } = data;
    const c = (p:number) => p >= 75 ? '#10B981' : p >= 60 ? '#F59E0B' : '#EF4444';
    return (<><div className="card" style={{marginBottom: "1.25rem", padding: "1.5rem", background: "linear-gradient(135deg,#1E293B,#0F172A)", color: "#F8FAFC", border: "none"}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem"}}>
          <div>
            <h3 style={{margin: "0 0 0.2rem 0", fontSize: "1.1rem", fontWeight: "800"}}>{student.name}</h3>
            <p style={{margin: "0", fontSize: "0.82rem", color: "#94A3B8"}}>
              {student.registrationNumber || student.rollNumber} &nbsp;|&nbsp; {student.department || ''} &nbsp;|&nbsp; Sem {student.semester || ''} &nbsp;|&nbsp; Section {student.section || ''}
            </p>
          </div>
          <div style={{textAlign: "center"}}>
            <div style={{fontSize: "2.2rem", fontWeight: "900", color: c(overall.percentage)}}>{overall.percentage}%</div>
            <div style={{fontSize: "0.72rem", color: "#94A3B8", letterSpacing: "0.03em"}}>Overall Attendance</div>
          </div>
        </div>
      </div>
      <div className="card" style={{padding: "0", overflow: "hidden"}}>
        <div style={{padding: "0.9rem 1.25rem", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center"}}>
          <h3 style={{margin: "0", fontSize: "0.875rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Subject-wise Attendance</h3>
          <span style={{fontSize: "0.78rem", color: "#94A3B8"}}>{rows.length} subject(s)</span>
        </div>
        <div style={{overflowX: "auto"}}>
          <table className="data-table" style={{width: "100%", borderCollapse: "collapse", minWidth: "480px"}}>
            <thead><tr >
              <th style={{textAlign: "left"}}>Subject</th>
              <th style={{textAlign: "center"}}>Present</th>
              <th style={{textAlign: "center"}}>Absent</th>
              <th style={{textAlign: "center"}}>Total</th>
              <th style={{textAlign: "center"}}>Attendance</th>
              <th style={{textAlign: "center"}}>Status</th>
            </tr></thead>
            <tbody>
              {rows.length === 0
                ? (<><tr><td colSpan={6} style={{textAlign: "center"}}>No attendance records found for this student.</td></tr></>)
                : rows.map((r:DocumentFields,i:number) => (<tr key={i} >
                    <td >
                      <div style={{fontWeight: "700", fontSize: "0.85rem", color: "var(--color-navy-dark)"}}>{r.subjectName}</div>
                      <div style={{fontSize: "0.72rem", color: "#94A3B8"}}>{r.subjectCode}</div>
                    </td>
                    <td style={{textAlign: "center"}}>{r.present}</td>
                    <td style={{textAlign: "center"}}>{r.absent}</td>
                    <td style={{textAlign: "center"}}>{r.total}</td>
                    <td style={{textAlign: "center"}}>
                      <div style={{fontWeight: "800", fontSize: "0.95rem", color: c(r.percentage)}}>{r.percentage}%</div>
                      <div style={{width: "72px", height: "4px", background: "#E2E8F0", borderRadius: "3px", margin: "4px auto 0"}}>
                        <div style={{width: `${r.percentage}%`, height: "100%", background: c(r.percentage), borderRadius: "3px"}}></div>
                      </div>
                    </td>
                    <td style={{textAlign: "center"}}>
                      <span className={`status-badge ${r.percentage >= 75 ? 'present' : 'warning'}`}>{r.status}</span>
                    </td>
                  </tr>))}
            </tbody>
          </table>
        </div>
        <div style={{padding: "0.9rem 1.25rem", background: "#F8FAFC", borderTop: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem"}}>
          <span style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>
            Overall: <span style={{color: c(overall.percentage)}}>{overall.percentage}%</span>{' '}
            <span style={{fontWeight: "400", color: "#64748B", fontSize: "0.8rem"}}>({overall.present}/{overall.total} classes)</span>
          </span>
          <span className={`status-badge ${overall.percentage >= 75 ? 'present' : 'warning'}`}>{overall.status}</span>
        </div>
      </div></>);
  }

  function _renderGroupReport(data:DocumentFields, page:number, pageSize:number) {
    const { summary, distribution, rows, meta, isLowAttendance, threshold } = data;
    const start = (page - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);
    const totalPages = Math.ceil(rows.length / pageSize);
    const c = (p:number) => p >= 75 ? '#10B981' : p >= 60 ? '#F59E0B' : '#EF4444';

    return (<><div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(148px,1fr))", gap: "0.75rem", marginBottom: "1.25rem"}}>
        {_sCard('Total Students', summary.totalStudents, 'users', '#2563EB')}
        {_sCard('Total Classes', summary.totalClasses, 'calendar', '#7C3AED')}
        {_sCard('Total Present', summary.totalPresent, 'check-circle', '#10B981')}
        {_sCard('Total Absent', summary.totalAbsent, 'x-circle', '#EF4444')}
        {_sCard('Avg. Attendance', summary.avgPercentage + '%', 'percent', summary.avgPercentage >= 75 ? '#10B981' : '#F59E0B')}
        {_sCard('Low Attendance', summary.lowCount, 'alert-triangle', '#F59E0B')}
      </div>

      {data.noAttendanceRecorded ? (<><div className="card" style={{padding: "0.75rem 1.25rem", marginBottom: "1.25rem", background: "#F8FAFC", border: "1px solid #CBD5E1", display: "flex", alignItems: "center", gap: "0.6rem"}}>
        <Icon name="info" style={{width: "18px", height: "18px", color: "#475569", flexShrink: "0"}} />
        <span style={{fontSize: "0.85rem", fontWeight: "600", color: "#334155"}}>No attendance has been recorded for this selection yet.</span>
      </div></>) : ''}

      {isLowAttendance ? (<><div className="card" style={{padding: "0.75rem 1.25rem", marginBottom: "1.25rem", background: "#FEF3C7", border: "1px solid #FCD34D", display: "flex", alignItems: "center", gap: "0.6rem"}}>
        <Icon name="alert-triangle" style={{width: "18px", height: "18px", color: "#B45309", flexShrink: "0"}} />
        <span style={{fontSize: "0.85rem", fontWeight: "600", color: "#92400E"}}>Low Attendance Report — Students below {threshold}% threshold shown.</span>
      </div></>) : ''}


      <div className="report-charts" style={{display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: "1rem", marginBottom: "1.25rem"}}>
        <div className="card" style={{padding: "1.25rem"}}>
          <h3 style={{fontSize: "0.82rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0 0 0.9rem 0"}}>
            <Icon name="bar-chart-2" style={{width: "14px", height: "14px", display: "inline"}} /> Attendance by Student (Top 12)
          </h3>
          <div style={{height: "230px", position: "relative"}}><canvas id="rpt-bar-chart"></canvas></div>
        </div>
        <div className="card" style={{padding: "1.25rem"}}>
          <h3 style={{fontSize: "0.82rem", fontWeight: "700", color: "var(--color-navy-dark)", margin: "0 0 0.9rem 0"}}>
            <Icon name="pie-chart" style={{width: "14px", height: "14px", display: "inline"}} /> Distribution
          </h3>
          <div style={{height: "140px", position: "relative", marginBottom: "0.6rem"}}><canvas id="rpt-dist-chart"></canvas></div>
          <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.35rem"}}>
            {_dBand('90–100%', distribution.excellent, '#10B981')}
            {_dBand('75–89%', distribution.good, '#059669')}
            {_dBand('60–74%', distribution.warning, '#F59E0B')}
            {_dBand('Below 60%', distribution.critical, '#EF4444')}
          </div>
        </div>
      </div>


      <div className="card" style={{padding: "0", overflow: "hidden"}}>
        <div style={{padding: "0.9rem 1.25rem", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem"}}>
          <div>
            <h3 style={{margin: "0", fontSize: "0.875rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>{meta.subjectName} — Student-wise Report</h3>
            {meta.dateFrom || meta.dateTo ? (<><p style={{margin: "0.15rem 0 0", fontSize: "0.75rem", color: "#94A3B8"}}>Period: {meta.dateFrom || '—'} to {meta.dateTo || '—'}</p></>) : ''}
          </div>
          <button className="btn-secondary" data-action="ReportsView.exportCSV" onClick={() => { exportCSV() }} >
            <Icon name="download" style={{width: "14px", height: "14px", display: "inline"}} /> Export CSV
          </button>
        </div>
        <div style={{overflowX: "auto"}}>
          <table className="data-table" style={{width: "100%", borderCollapse: "collapse", minWidth: "540px"}}>
            <thead><tr >
              <th style={{textAlign: "left"}}>#</th>
              <th style={{textAlign: "left"}}>Reg. No.</th>
              <th style={{textAlign: "left"}}>Student Name</th>
              <th style={{textAlign: "center"}}>Present</th>
              <th style={{textAlign: "center"}}>Absent</th>
              <th style={{textAlign: "center"}}>Total</th>
              <th style={{textAlign: "center"}}>Attendance</th>
              <th style={{textAlign: "center"}}>Status</th>
            </tr></thead>
            <tbody>
              {pageRows.length === 0
                ? (<><tr><td colSpan={8} style={{textAlign: "center"}}>No records match the selected filters.</td></tr></>)
                : pageRows.map((r:DocumentFields, i:number) => (<tr key={i}  onMouseOver={event => { event.currentTarget.style.background='#F8FAFC' }} onMouseOut={event => { event.currentTarget.style.background='' }}>
                    <td >{start + i + 1}</td>
                    <td >{r.regNo}</td>
                    <td >{r.name}</td>
                    <td style={{textAlign: "center"}}>{r.present}</td>
                    <td style={{textAlign: "center"}}>{r.absent}</td>
                    <td style={{textAlign: "center"}}>{r.total}</td>
                    <td style={{textAlign: "center"}}><span style={{fontWeight: "800", fontSize: "0.9rem", color: c(r.percentage)}}>{r.percentage}%</span></td>
                    <td style={{textAlign: "center"}}><span className={`status-badge ${r.percentage >= 75 ? 'present' : 'warning'}`}>{r.status}</span></td>
                  </tr>))}
            </tbody>
          </table>
        </div>
        {rows.length > pageSize ? (<><div style={{padding: "0.8rem 1.25rem", borderTop: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem"}}>
            <span style={{fontSize: "0.78rem", color: "#64748B"}}>Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length} students</span>
            <div style={{display: "flex", gap: "0.5rem", alignItems: "center"}}>
              <button className="btn-secondary"  data-action="ReportsView.changePage" onClick={() => { changePage(-1) }} disabled={page <= 1}>
                ← Prev
              </button>
              <span style={{padding: "0.3rem 0.7rem", fontSize: "0.78rem", fontWeight: "700", color: "var(--color-navy-dark)", background: "#F1F5F9", borderRadius: "4px"}}>{page} / {totalPages}</span>
              <button className="btn-secondary"  data-action="ReportsView.changePage" onClick={() => { changePage(1) }} disabled={page >= totalPages}>
                Next →
              </button>
            </div>
          </div></>) : ''}
      </div></>);
  }

  function _sCard(label:string, value:number|string, icon:string, color:string) {
    return (<><div className="card" style={{padding: "0.9rem", textAlign: "center"}}>
      <div style={{width: "34px", height: "34px", borderRadius: "50%", background: `${color}1A`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 0.4rem"}}>
        <Icon name={icon} style={{width: "16px", height: "16px", color: color}} />
      </div>
      <div style={{fontSize: "1.35rem", fontWeight: "900", color: "var(--color-navy-dark)", lineHeight: "1.1"}}>{value}</div>
      <div style={{fontSize: "0.7rem", color: "#94A3B8", marginTop: "0.2rem", fontWeight: "600"}}>{label}</div>
    </div></>);
  }

  function _dBand(label:string, count:number, color:string) {
    return (<><div style={{display: "flex", alignItems: "center", gap: "0.35rem"}}>
      <div style={{width: "9px", height: "9px", borderRadius: "2px", background: color, flexShrink: "0"}}></div>
      <span style={{fontSize: "0.72rem", color: "#64748B"}}>{label}: <strong>{count}</strong></span>
    </div></>);
  }

  /* ── CHARTS ── */

  function _initCharts() {
    if (!state.reportData || !state.reportData.chart) return;
    const { chart, distribution } = state.reportData;
    if (state.chartInstance) { try { state.chartInstance.destroy(); } catch(e){} state.chartInstance = null; }
    if (state.distChartInstance) { try { state.distChartInstance.destroy(); } catch(e){} state.distChartInstance = null; }

    const ctx1 = document.querySelector<HTMLCanvasElement>('#rpt-bar-chart');
    if (ctx1 && window.Chart) {
      state.chartInstance = new window.Chart(ctx1, {
        type: 'bar',
        data: {
          labels: chart.labels,
          datasets: [{ label: 'Attendance %', data: chart.data,
            backgroundColor: chart.data.map((v:number) => v >= 75 ? '#059669' : '#F59E0B'),
            borderRadius: 5, borderSkipped: false }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { min: 0, max: 100, ticks: { callback: (v:number|string) => v + '%', font: { size: 10 } }, grid: { color: '#F1F5F9' } },
            x: { ticks: { font: { size: 10 } }, grid: { display: false } }
          }
        }
      });
    }

    const ctx2 = document.querySelector<HTMLCanvasElement>('#rpt-dist-chart');
    if (ctx2 && window.Chart && distribution) {
      state.distChartInstance = new window.Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['90–100%', '75–89%', '60–74%', 'Below 60%'],
          datasets: [{ data: [distribution.excellent, distribution.good, distribution.warning, distribution.critical],
            backgroundColor: ['#10B981', '#059669', '#F59E0B', '#EF4444'], borderWidth: 2, borderColor: '#fff' }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, cutout: '65%' }
      });
    }
  }

    const user = authService.getCurrentUser();
    if(!user)return;
    if (!user) return (<><div className="card" style={{padding: "2rem"}}>Please log in.</div></>);
    const isFaculty = AuthorizationService.isAcademicStaff(user);

    return (<><div className="page-header" style={{marginBottom: "1.5rem"}}>
        <div>
          <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", margin: "0 0 0.25rem 0"}}>
            Reports &amp; Analytics
          </h1>
          <p style={{color: "var(--color-text-muted)", fontSize: "0.875rem", margin: "0"}}>
            Generate attendance reports by section, subject, or student.
            {isFaculty ? (<><span style={{background: "#EFF6FF", color: "#1D4ED8", padding: "2px 8px", borderRadius: "4px", fontSize: "0.78rem", fontWeight: "700", marginLeft: "6px"}}>Scope: Assigned Data Only</span></>) : ''}
          </p>
        </div>
      </div>


      <div className="card" style={{marginBottom: "1.5rem", padding: "1.5rem"}}>


        <div style={{marginBottom: "1.25rem"}}>
          <h3 style={{fontSize: "0.78rem", fontWeight: "700", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: ".05em", margin: "0 0 0.5rem 0"}}>
            Quick Student Search
          </h3>
          <div style={{display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap"}}>
            <input id="rpt-reg-search" type="text" className="form-input"
              placeholder="Enter Registration Number (e.g. 2025CSSIDHANT)"
              style={{flex: "1", minWidth: "220px"}}
              onKeyDown={event => { if(!event.nativeEvent.isComposing && event.key==='Enter') searchStudent() }}  />
            <button className="btn-primary" data-action="ReportsView.searchStudent" onClick={() => { searchStudent() }} style={{whiteSpace: "nowrap"}}>
              <Icon name="search" style={{width: "15px", height: "15px", display: "inline"}} /> Search
            </button>
          </div>
        </div>


        <div style={{display: "flex", alignItems: "center", gap: "0.75rem", margin: "1.1rem 0"}}>
          <div style={{flex: "1", height: "1px", background: "#E2E8F0"}}></div>
          <span style={{fontSize: "0.75rem", color: "#94A3B8", fontWeight: "600"}}>OR FILTER BY CLASS / SUBJECT</span>
          <div style={{flex: "1", height: "1px", background: "#E2E8F0"}}></div>
        </div>


        <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(175px,1fr))", gap: "0.75rem 1rem", marginBottom: "1rem"}}>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Report Type</label>
            <select id="rpt-type" value={state.reportType} className="form-input" data-action="ReportsView.onReportTypeChange" onChange={event => { onReportTypeChange(event.currentTarget.value) }}>
              <option value="attendance">Attendance Report</option>
              <option value="low-attendance">Low Attendance Report</option>
            </select>
          </div>

          <div id="rpt-threshold-wrap" style={{display:state.reportType==="low-attendance"?"block":"none"}}>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Threshold (%)</label>
            <input id="rpt-threshold" type="number" className="form-input" defaultValue="75" min="1" max="100"  />
          </div>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Academic Year</label>
            <select id="rpt-year" className="form-input" data-action="ReportsView.onFilterChange" onChange={event => { onFilterChange('year',event.currentTarget.value) }}>
              <option value="">— Select Year —</option>

            {state.years.map(r=><option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Department {isFaculty ? '🔒' : ''}</label>
            <select id="rpt-dept" value={state.dept} className="form-input" data-action="ReportsView.onFilterChange" onChange={event => { onFilterChange('dept',event.currentTarget.value) }}
              disabled={isFaculty} style={isFaculty?{pointerEvents:'none',opacity:0.8}:undefined}>
              <option value="">— Select Department —</option>

            {state.depts.map(r=><option key={r.name} value={r.name}>{r.code} — {r.name}</option>)}
            </select>
          </div>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Semester {isFaculty ? '🔒' : ''}</label>
            <select id="rpt-semester" value={state.semester} className="form-input" data-action="ReportsView.onFilterChange" onChange={event => { onFilterChange('semester',event.currentTarget.value) }}
              disabled={isFaculty} style={isFaculty?{pointerEvents:'none',opacity:0.8}:undefined}>
              <option value="">— Select Semester —</option>
            {state.sems.map(r=><option key={r} value={r}>Semester {r}</option>)}
            </select>
          </div>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Section {isFaculty ? '🔒' : ''}</label>
            <select id="rpt-section" value={state.section} className="form-input" data-action="ReportsView.onFilterChange" onChange={event => { onFilterChange('section',event.currentTarget.value) }}
              disabled={isFaculty} style={isFaculty?{pointerEvents:'none',opacity:0.8}:undefined}>
              <option value="">— Select Section —</option>
            {state.sections.map(r=><option key={r.id} value={r.id}>Section {r.section} ({r.name})</option>)}
            </select>
          </div>

          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Subject</label>
            <select data-action="ReportsView.onFilterChange" onChange={event => { onFilterChange('subject',event.currentTarget.value) }} id="rpt-subject" value={state.subject} className="form-input">
              <option value="">All Subjects</option>
            {state.subjects.map(r=><option key={r.id} value={r.id}>{r.code} — {r.name}</option>)}
            </select>
          </div>
        </div>


        <div style={{display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "flex-end", marginBottom: "1rem"}}>
          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Date From</label>
            <input id="rpt-date-from" type="date" className="form-input" style={{minWidth: "150px"}}  />
          </div>
          <div>
            <label style={{fontSize: "0.75rem", fontWeight: "600", color: "var(--color-text-muted)", display: "block", marginBottom: "0.3rem"}}>Date To</label>
            <input id="rpt-date-to" type="date" className="form-input" style={{minWidth: "150px"}}  />
          </div>
          <div style={{display: "flex", gap: "0.4rem", flexWrap: "wrap", paddingBottom: "1px"}}>
            <button className="btn-secondary"  data-action="ReportsView.setQuickDate" onClick={() => { setQuickDate('week') }}>This Week</button>
            <button className="btn-secondary"  data-action="ReportsView.setQuickDate" onClick={() => { setQuickDate('month') }}>This Month</button>
            <button className="btn-secondary"  data-action="ReportsView.setQuickDate" onClick={() => { setQuickDate('clear') }}>Clear Dates</button>
          </div>
        </div>


        <div style={{display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center"}}>
          <button className="btn-primary" data-action="ReportsView.generateReport" onClick={() => { generateReport() }} >
            <Icon name="bar-chart-2" style={{width: "16px", height: "16px", display: "inline"}} />
            Generate Report
          </button>
          <button className="btn-secondary" data-action="ReportsView.clearFilters" onClick={() => { clearFilters() }} >
            <Icon name="x-circle" style={{width: "16px", height: "16px", display: "inline"}} />
            Clear Filters
          </button>
        </div>
      </div>


      <div id="rpt-results-area">{_renderResultsArea()}</div></>);
}
