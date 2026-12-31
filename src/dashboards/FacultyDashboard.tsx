import { DashboardLoading } from '../ui/DashboardWidgets'
import { useLayoutEffect, useRef } from 'react'
import { router } from '../routing/router'
import { Icon } from '../ui/Icon'
import { DashboardData, useDashboard, type DashboardProps, type User } from './session'

export class FacultyData extends DashboardData {
  loading = true
  private started = false
  assignments: Awaited<ReturnType<typeof assignmentService.getAssignments>> = []
  classes: DocumentFields[] = []
  students: DocumentFields[] = []
  subjects: DocumentFields[] = []
  todaySchedule: Awaited<ReturnType<typeof MasterTimetableService.getFacultyScheduleForDate>> = []
  timetablesMap: Record<string,DocumentFields> = {}

  async load(user:User) {
    if (this.started) return
    this.started = true
    try {
      let facultyList: DocumentFields[] = [];
      if (typeof facultyService !== 'undefined' && facultyService.getFacultyFromFirestore) {
        facultyList = await facultyService.getFacultyFromFirestore();
      } else {
        facultyList = typeof facultyService !== 'undefined' ? facultyService.getFaculty() : [];
      }
      const myFaculty = facultyList.find(f => f.email === user.email || f.userId === user.uid) || { id: user.uid || user.id, name: user.name || user.displayName || 'Faculty', email: user.email };

      if (this.retired) return
      this.assignments = typeof assignmentService !== 'undefined' ? await assignmentService.getAssignments() : [];

      const todayStr = new Date().toISOString().split('T')[0];
      if (this.retired) return
      if (typeof window.MasterTimetableService !== 'undefined' && myFaculty) {
        const myFacUid = 'uid' in myFaculty ? String(myFaculty.uid || '') : '';
        const facIds = window.MasterTimetableService.resolveAuthorizedFacultyIds
          ? await window.MasterTimetableService.resolveAuthorizedFacultyIds(user)
          : [myFacUid || myFaculty.id].filter(Boolean);
        this.todaySchedule = await window.MasterTimetableService.getFacultyScheduleForDate(facIds, todayStr);
      } else {
        this.todaySchedule = [];
      }


      if (this.retired) return
      if (typeof classService !== 'undefined' && classService.getClassesFromFirestore) {
        this.classes = await classService.getClassesFromFirestore();
      } else {
        this.classes = typeof classService !== 'undefined' ? classService.getClasses() : [];
      }

      if (this.retired) return
      if (typeof subjectService !== 'undefined' && subjectService.getSubjectsFromFirestore) {
        this.subjects = await subjectService.getSubjectsFromFirestore();
      } else {
        this.subjects = typeof subjectService !== 'undefined' ? subjectService.getSubjects() : [];
      }

      if (this.retired) return
      if (typeof studentService !== 'undefined' && studentService.getStudentsFromFirestore) {
        this.students = await studentService.getStudentsFromFirestore();
      } else {
        this.students = typeof studentService !== 'undefined' ? studentService.getStudents() : [];
      }

      this.timetablesMap = {};
      if (this.retired) return
      if (typeof TimetableService !== 'undefined') {
        const allTts = await TimetableService.getAllTimetables();
        for (const tt of allTts) {
          this.timetablesMap[tt.id] = tt;
        }
      }

      this.loading = false;
      this.refresh()
    } catch (err) {
      this.loading = false;
      console.error("Failed to load assignments for dashboard:", err);
      this.refresh()
    }

}

}
export function FacultyDashboard({screen,data}: DashboardProps & {data: FacultyData}) {
  useDashboard(data,screen)
  const {user} = screen
    const facultyList = typeof facultyService !== 'undefined' ? facultyService.getFaculty() : [];
    const myFaculty = facultyList.find(f => f.email === user.email || f.userId === user.uid) || { id: user.uid || user.id, name: user.name || user.displayName || 'Faculty', email: user.email };
    const roleTitle = user.role === 'LAB_ASSISTANT' ? 'Lab Assistant' : 'Faculty';

  if (data.loading) return <DashboardLoading name={myFaculty.name} description={roleTitle+' Portal — Loading your assigned classes...'} />
  const myFacultyUid = 'uid' in myFaculty ? String(myFaculty.uid || '') : '';
  const assignments = data.assignments.filter(a => myFaculty && (a.facultyId === myFaculty.id || (myFacultyUid && a.facultyId === myFacultyUid) || a.facultyId === user.uid));

    return (<><div className="page-header" style={{marginBottom: "1.75rem"}}>
        <h1 style={{fontSize: "1.75rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>
          Welcome, {myFaculty.name}
        </h1>
        <p style={{color: "var(--text-secondary)", fontSize: "0.95rem"}}>
          {roleTitle} Portal — Manage your assigned classes, lectures, and student attendance.
        </p>
      </div>


      <div style={{display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "1rem", marginBottom: "1.75rem"}}>
        <button type="button" className="glass-card" onClick={() => { router.navigateTo('mark-attendance') }} style={{display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", border: "1px solid #163A8A", cursor: "pointer", background: "linear-gradient(135deg, #163A8A, #1D4ED8)", color: "#FFF"}}>
          <Icon name="check-square" style={{width: "22px", height: "22px", flexShrink: 0}} />
          <span style={{fontSize: "0.95rem", fontWeight: "700"}}>Mark Attendance</span>
        </button>

        <button type="button" className="glass-card" onClick={() => { router.navigateTo('attendance-history') }} style={{display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", cursor: "pointer"}}>
          <Icon name="history" style={{width: "22px", height: "22px", color: "#0F766E", flexShrink: 0}} />
          <span style={{fontSize: "0.95rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Attendance History</span>
        </button>

        <button type="button" className="glass-card" onClick={() => { router.navigateTo('timetable') }} style={{display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", cursor: "pointer"}}>
          <Icon name="calendar" style={{width: "22px", height: "22px", color: "#92400E", flexShrink: 0}} />
          <span style={{fontSize: "0.95rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>My Timetable</span>
        </button>

        <button type="button" className="glass-card" onClick={() => { router.navigateTo('digital-learning') }} style={{display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", cursor: "pointer"}}>
          <Icon name="book-open" style={{width: "22px", height: "22px", color: "#047857", flexShrink: 0}} />
          <span style={{fontSize: "0.95rem", fontWeight: "700", color: "var(--color-navy-dark)"}}>Assignments &amp; Learning</span>
        </button>
      </div>


      <div style={{display: "grid", gridTemplateColumns: "2fr 1fr", gap: "2rem"}}>


        <div className="glass-panel" style={{padding: "2rem", background: "rgba(255,255,255,0.6)"}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", borderBottom: "1px solid var(--glass-border)", paddingBottom: "1rem"}}>
            <div>
              <h3 style={{fontSize: "1.25rem", fontWeight: "700", color: "var(--color-navy-dark)", display: "flex", alignItems: "center", gap: "8px"}}>
                <Icon name="calendar-check" style={{color: "var(--color-primary)"}} /> Today's Schedule
              </h3>
              <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", marginTop: "4px"}}>{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}</p>
            </div>
            <span className="status-badge present">{assignments.length} Assigned Classes</span>
          </div>

          <div style={{display: "flex", flexDirection: "column", gap: "1rem"}}>
            {(() => {
              if (typeof window.MasterTimetableService === 'undefined') {
                return (<><div style={{padding: "1rem", color: "var(--color-text-muted)"}}>MasterTimetableService not fully loaded.</div></>);
              }

              const todayStr = new Date().toISOString().split('T')[0];
              const todayAssignments = data.todaySchedule || [];
              const classes = data.classes;
              const subjects = data.subjects;
              const students = data.students;


              if (todayAssignments.length === 0) {
                return (<><div style={{padding: "3rem", textAlign: "center", color: "var(--color-text-muted)", background: "rgba(255,255,255,0.4)", borderRadius: "var(--radius-lg)", border: "1px dashed var(--glass-border)"}}>
                    <div style={{width: "56px", height: "56px", borderRadius: "50%", background: "#FFF", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--glass-shadow)", marginBottom: "1rem"}}>
                      <Icon name="coffee" style={{width: "28px", height: "28px", color: "var(--color-text-light)"}} />
                    </div>
                    <div style={{fontWeight: "700", fontSize: "1.15rem", color: "var(--color-navy-dark)"}}>No classes scheduled for today.</div>
                    <p style={{fontSize: "0.9rem", marginTop: "0.5rem"}}>Enjoy your day or catch up on academic work.</p>
                  </div></>);
              }

              return todayAssignments.map((data,index) => {
                const classId = data.sectionId || data.classId;
                const subjectId = data.subjectId;
                const cls = classes.find(c => c.id === classId);
                const sub = subjects.find(s => s.id === subjectId);
                const clsName = cls ? cls.name : classId;
                const subName = sub ? sub.name : subjectId;
                const numStudents = students.filter(s => s.classId === classId).length;

                return (<div key={data.id || [classId,subjectId,data.startTime,index].join('-')} className="glass-card" style={{display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFF", padding: "1.25rem"}}>
                    <div>
                      <div style={{display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem"}}>
                        <span className="status-badge pending" style={{background: "rgba(99, 102, 241, 0.15)", color: "var(--color-secondary)", border: "none"}}>{data.startTime} – {data.endTime}</span>
                        <span style={{fontSize: "0.85rem", fontWeight: "700", color: "var(--color-text-muted)"}}>{clsName}</span>
                      </div>
                      <h4 style={{fontSize: "1.15rem", fontWeight: "800", color: "var(--color-navy-dark)", marginBottom: "0.25rem"}}>{subName}</h4>
                      <p style={{fontSize: "0.85rem", color: "var(--color-text-muted)", display: "flex", alignItems: "center", gap: "4px"}}>
                        <Icon name="users" style={{width: "14px"}} /> {numStudents} Students Enrolled
                      </p>
                    </div>
                    <div>
                      <button className="btn-primary" onClick={() => { router.navigateTo('mark-attendance', { classId: classId, subjectId: subjectId, date: todayStr }) }} >
                        <Icon name="check-square" style={{width: "18px"}} /> Mark Attendance
                      </button>
                    </div>
                  </div>);
              });
            })()}
          </div>
        </div>


        <div style={{display: "flex", flexDirection: "column", gap: "2rem"}}>

          <div className="glass-panel" style={{padding: "1.5rem", background: "rgba(255,255,255,0.8)"}}>
            <h3 style={{fontSize: "1.05rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "8px"}}>
              <Icon name="bell" style={{color: "var(--color-warning)"}} /> Recent Notifications
            </h3>
            <div style={{fontSize: "0.9rem", color: "var(--color-text-muted)", padding: "1rem", background: "#FFF", borderRadius: "var(--radius-md)", border: "1px solid var(--glass-border)"}}>
              No urgent alerts for you at this time.
            </div>
          </div>

          <div className="glass-panel" style={{padding: "1.5rem", background: "rgba(255,255,255,0.8)", flex: "1"}}>
            <h3 style={{fontSize: "1.05rem", fontWeight: "700", color: "var(--color-navy-dark)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "8px"}}>
              <Icon name="bar-chart-2" style={{color: "var(--color-accent)"}} /> Subject Attendance
            </h3>
            <div style={{height: "220px", position: "relative"}}>
              <AttendanceChart />
            </div>
          </div>

        </div>
      </div></>);
}

function AttendanceChart() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = canvas.current
    if (!ctx || !window.Chart) return
    let chart: {destroy(): void} | undefined
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || !window.Chart) return
      chart = new window.Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['Subject A', 'Subject B', 'Subject C'],
          datasets: [{
            label: 'Avg. Attendance (%)',
            data: [88, 76, 92],
            backgroundColor: ['#3B82F6', '#1E3A8A', '#60A5FA'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { min: 50, max: 100, grid: { color: 'rgba(0,0,0,0.05)' } },
            x: { grid: { display: false } }
          }
        }
      });

    })
    return () => {
      cancelled = true
      chart?.destroy()
    }
  }, [])
  return <canvas ref={canvas} id="facultyAttendanceChart" />
}
