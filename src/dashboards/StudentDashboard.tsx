import { learning } from '../modules/DigitalLearningView'
import { studentDashboard } from '../dashboards/StudentData'
import { Fragment, type ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { router } from '../routing/router'
import { useDashboard, type DashboardProps, type User } from './session'
import type { StudentData } from './StudentData'

type Props = {user: User; data: StudentData}
export function StudentDashboard({screen}: DashboardProps) {
  const data = studentDashboard
  useDashboard(data,screen)
  return screen.workspace === 'lms'
    ? <LearningDashboard user={screen.user} data={data} />
    : <CampusDashboard user={screen.user} data={data} />
}

function TimetablePanel({data}: Pick<Props,'data'>) {
  let timetableBody: ReactNode = '';
    if (data.loading.timetable) {
      timetableBody = (<><div className="stu-state-box">Loading today's schedule...</div></>);
    } else if (data.errors.timetable) {
      timetableBody = (<><div className="stu-state-box stu-state-box--error">
          <p style={{margin: "0 0 10px", fontWeight: "600"}}>Unable to load today's timetable.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { data.retryLms() }}>
            <Icon name="refresh-cw" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Retry
          </button>
        </div></>);
    } else if (!data.todaySlots || data.todaySlots.length === 0) {
      timetableBody = (<><div className="stu-state-box">
          <Icon name="calendar-check" style={{width: "28px", height: "28px", marginBottom: "6px", opacity: "0.65"}} aria-hidden="true" />
          <div style={{fontWeight: "700", color: "#071D49"}}>No classes scheduled today.</div>
          <div style={{fontSize: "0.82rem", marginTop: "4px"}}>Check the full weekly schedule for upcoming sessions.</div>
        </div></>);
    } else {
      timetableBody = (<><div className="table-container" role="region" aria-label="Today's Timetable" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Subject</th>
                <th scope="col">Faculty</th>
                <th scope="col">Room</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.todaySlots.map((slot,index) => (<Fragment key={[slot.startTime,slot.subjectName,index].join('-')}><tr>
                  <td style={{whiteSpace: "nowrap", fontWeight: "700"}}>{String(slot.startTime)} – {String(slot.endTime)}</td>
                  <td style={{fontWeight: "700", color: "#071D49"}}>{String(slot.subjectName)}</td>
                  <td>{String(slot.facultyName)}</td>
                  <td>{String(slot.room)}</td>
                  <td><span className="status-badge active">{String(slot.status)}</span></td>
                </tr></Fragment>))}
            </tbody>
          </table>
        </div></>);
    }

    return (<><section className="stu-panel">
        <div className="stu-panel-header">
          <h2 className="stu-panel-title">
            <Icon name="calendar" aria-hidden="true" />
            Today's Timetable {data.todayTimetableDay ? (<><small style={{fontSize: "0.78rem", color: "#64748B", fontWeight: "600"}}>({String(data.todayTimetableDay)})</small></>) : ''}
          </h2>
          <button type="button" className="stu-link-btn" onClick={() => { router.navigateTo('timetable') }}>
            <span>Full Timetable</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </div>
        {timetableBody}
      </section></>);
}

type StatisticProps = {
  variant: 'sky' | 'mint' | 'teal' | 'lavender' | 'gold'
  label: string
  icon: string
  value: ReactNode
  note: ReactNode
  children?: ReactNode
}

function StudentStatistic({variant,label,icon,value,note,children}: StatisticProps) {
  return <article className={'stu-stat-card stu-stat-card--'+variant}>
    <div className="stu-stat-top">
      <span className="stu-stat-label">{label}</span>
      <span className="stu-stat-icon" aria-hidden="true"><Icon name={icon} /></span>
    </div>
    <div className="stu-stat-value">{value}</div>
    <div className="stu-stat-note">{note}</div>
    {children}
  </article>
}

function CampusDashboard({user,data}: Props) {
  const rawName = (data.myStudent && !data.profileMissing && data.myStudent.name)
      ? data.myStudent.name
      : (user.name || user.displayName || 'Student');
    const studentName = String(rawName);
    const firstName = String(String(rawName).split(' ')[0]);

    // Stat 1: Attendance
    let attValue: ReactNode = (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>);
    let attNote = 'Checking attendance records...';
    if (!data.loading.attendance) {
      if (data.errors.attendance) {
        attValue = (<><span className="stu-stat-value--unavailable">Error</span></>);
        attNote = 'Unable to load attendance.';
      } else if (data.profileMissing) {
        attValue = (<><span className="stu-stat-value--unavailable">Unavailable</span></>);
        attNote = 'Student profile not linked.';
      } else if (data.attendanceStats) {
        attValue = `${data.attendanceStats.percentage}%`;
        attNote = `Overall attendance (${data.attendanceStats.present}/${data.attendanceStats.total} classes)`;
      }
    }

    // Stat 2: Upcoming Exams
    let examValue: ReactNode = (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>);
    let examNote = 'Checking exam schedule...';
    if (!data.loading.exams) {
      if (data.errors.exams || data.examPeriodCount === null) {
        examValue = (<><span className="stu-stat-value--unavailable">Unavailable</span></>);
        examNote = 'Exam schedule could not be verified.';
      } else if (data.examPeriodCount === 0) {
        examValue = '0';
        examNote = 'No upcoming exam periods active.';
      } else {
        examValue = `${data.examPeriodCount}`;
        const nextTitle = data.nextExamInfo ? String(data.nextExamInfo.name || 'Exam Period') : 'Exam Period';
        const nextDate = data.nextExamInfo && (data.nextExamInfo.startDate || data.nextExamInfo.examDate)
          ? ` (${String(data.nextExamInfo.startDate || data.nextExamInfo.examDate)})`
          : '';
        examNote = `Next: ${nextTitle}${nextDate}`;
      }
    }

    // Stat 3: Pending Fees (Honest unavailable — no fee backend exists)
    const feeValue = (<><span className="stu-stat-value--unavailable">Unavailable</span></>);
    const feeNote = 'Fee management backend not configured.';

    // Stat 4: Library Status
    let libValue: ReactNode = (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>);
    let libNote = 'Checking library account...';
    if (!data.loading.library) {
      if (data.errors.library) {
        libValue = (<><span className="stu-stat-value--unavailable">Unavailable</span></>);
        libNote = 'Unable to load library status.';
      } else {
        const l = data.libraryStats || { issued: 0, overdue: 0, fine: 0 };
        libValue = `${l.issued} Issued`;
        libNote = `${l.overdue} Overdue · ₹${l.fine} Pending Fine`;
      }
    }

    // The original built these projections but did not insert the subject
    // breakdown or simulator in the returned dashboard.
    if (!data.loading.attendance && !data.errors.attendance && !data.profileMissing &&
        data.attendanceStats && data.attendanceStats.total > 0 && window.CampusIntelligenceService) {
      CampusIntelligenceService.calculateProjection(data.attendanceStats.total, data.attendanceStats.present, 5)
      CampusIntelligenceService.generateStudentSignals(data.attendanceStats)
    }

    // Academic Snapshot fields for compact Welcome Banner
    const stu = data.myStudent || {};
    const department = (!data.profileMissing && stu.department) ? stu.department : '';
    const semester = (!data.profileMissing && stu.semester) ? `Sem ${stu.semester}` : '';
    const section = (!data.profileMissing && stu.section) ? `Sec ${stu.section}` : '';
    const rollNumber = (!data.profileMissing && (stu.rollNumber || stu.rollNo))
      ? (stu.rollNumber || stu.rollNo)
      : '';
    const registrationNumber = (!data.profileMissing && (stu.registrationNumber || stu.registrationNo || stu.regNo))
      ? (stu.registrationNumber || stu.registrationNo || stu.regNo)
      : '';

    // Recent Updates (top 3 real student notifications)
    const notifications = (typeof notificationService !== 'undefined')
      ? notificationService.getNotifications(user).slice(0, 3)
      : [];

    const snapshotChips = [
      rollNumber ? `Roll: ${rollNumber}` : '',
      registrationNumber ? `Reg: ${registrationNumber}` : '',
      department,
      [semester, section].filter(Boolean).join(' · ')
    ].filter(Boolean);

    return (<><section className="stu-banner stu-erp-banner" aria-label="Student ERP Overview">
        <div className="stu-banner-copy">
          <div className="stu-banner-eyebrow">STUDENT ERP</div>
          <h1 className="stu-banner-title">Welcome, {firstName}</h1>
          <p className="stu-banner-desc">
            {studentName} — View attendance, examinations, and library services in one place.
          </p>
          {snapshotChips.length > 0 ? (<><div className="stu-snapshot-chips">
              {snapshotChips.map(c => (<Fragment key={c}><span className="stu-snapshot-chip">{String(c)}</span></Fragment>))}
            </div></>) : ''}
        </div>
      </section>


      <section className="stu-stats-grid" aria-label="ERP Summary Statistics">
        <StudentStatistic variant="sky" label="Attendance" icon="check-circle-2"
          value={attValue} note={String(attNote)}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.navigateTo('attendance-history') }}>
            <span>Subject-Wise Attendance</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>

        <StudentStatistic variant="lavender" label="Upcoming Exams" icon="calendar-clock"
          value={examValue} note={examNote}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.navigateTo('hall-ticket') }}>
            <span>Hall Ticket</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>

        <StudentStatistic variant="gold" label="Pending Fees" icon="wallet"
          value={feeValue} note={String(feeNote)}>
        </StudentStatistic>

        <StudentStatistic variant="mint" label="Library Status" icon="book-marked"
          value={libValue} note={String(libNote)}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.navigateTo('library') }}>
            <span>Open Library</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>
      </section>


      <div className="stu-panels-grid">
        <div className="stu-panel-col">

          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="award" aria-hidden="true" />
                Quick Campus Actions
              </h2>
            </div>
            <div className="stu-exam-actions-grid">
              <button type="button" className="stu-exam-action-card stu-exam-action-card--priority" onClick={() => { router.navigateTo('hall-ticket') }}>
                <span className="stu-exam-action-icon" aria-hidden="true"><Icon name="ticket" /></span>
                <span>
                  <span className="stu-exam-action-title">Hall Ticket</span>
                  <span className="stu-exam-action-sub">View & Print</span>
                </span>
              </button>
              <button type="button" className="stu-exam-action-card stu-exam-action-card--priority" onClick={() => { router.navigateTo('exam-results') }}>
                <span className="stu-exam-action-icon" aria-hidden="true"><Icon name="graduation-cap" /></span>
                <span>
                  <span className="stu-exam-action-title">Exam Results</span>
                  <span className="stu-exam-action-sub">Grades & SGPA</span>
                </span>
              </button>
              <button type="button" className="stu-exam-action-card" onClick={() => { router.navigateTo('mid-term-marks') }}>
                <span className="stu-exam-action-icon" aria-hidden="true"><Icon name="file-spreadsheet" /></span>
                <span>
                  <span className="stu-exam-action-title">Mid-Term Marks</span>
                  <span className="stu-exam-action-sub">Internal Scores</span>
                </span>
              </button>
              <button type="button" className="stu-exam-action-card" onClick={() => { router.navigateTo('exam-form') }}>
                <span className="stu-exam-action-icon" aria-hidden="true"><Icon name="file-text" /></span>
                <span>
                  <span className="stu-exam-action-title">Exam Forms</span>
                  <span className="stu-exam-action-sub">Registration</span>
                </span>
              </button>
            </div>
          </section>
        </div>

        <div className="stu-panel-col">

          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="bell" aria-hidden="true" />
                Recent Updates
              </h2>
              <button type="button" className="stu-link-btn" onClick={() => { router.navigateTo('notifications') }}>
                <span>View All</span>
              </button>
            </div>
            {notifications.length === 0 ? (<><div className="stu-state-box" style={{padding: "16px"}}>No recent notices or updates.</div></>) : (<><div className="stu-activity-list">
                {notifications.map(n => (<Fragment key={n.id}><button type="button" className="stu-activity-item" onClick={() => { router.handleNotificationClick(String(n.id), String(n.relatedModule || '')) }}>
                    <Icon name={n.isRead ? 'bell' : 'bell-ring'} style={{width: "16px", height: "16px", color: "var(--workspace-primary)", marginTop: "2px", flexShrink: "0"}} aria-hidden="true" />
                    <span style={{minWidth: "0", flex: "1"}}>
                      <strong style={{display: "block", fontSize: "0.84rem", color: "#071D49"}}>{String(n.title || 'Academic Notice')}</strong>
                      <span style={{display: "block", fontSize: "0.78rem", color: "#475569", marginTop: "1px"}}>{String(n.message || '')}</span>
                    </span>
                  </button></Fragment>))}
              </div></>)}
          </section>
        </div>
      </div></>);
}

function LearningDashboard({user,data}: Props) {
  const rawName = (data.myStudent && !data.profileMissing && data.myStudent.name)
      ? data.myStudent.name
      : (user.name || user.displayName || 'Student');
    const firstName = String(String(rawName).split(' ')[0]);
    const st = data.myStudent || {};
    const deptText = (!data.profileMissing && st.department) ? st.department : '';
    const semText = (!data.profileMissing && st.semester) ? `Semester ${st.semester}` : '';

    const courses = data.lmsCourses || [];
    const resources = data.lmsResources || [];
    const assignmentResources = resources.filter(r => r.resourceType === 'ASSIGNMENT');
    const quizResources = resources.filter(r => r.resourceType === 'QUIZ');
    const materialResources = resources.filter(r => r.resourceType !== 'ASSIGNMENT' && r.resourceType !== 'QUIZ');

    const reviewedSet = (typeof LearningResourceService !== 'undefined' && LearningResourceService.getReviewedResourceIds)
      ? LearningResourceService.getReviewedResourceIds(user)
      : new Set();
    const totalResCount = resources.length;
    const reviewedCount = resources.filter(r => reviewedSet.has(r.id)).length;
    const progressPct = totalResCount > 0 ? Math.round((reviewedCount / totalResCount) * 100) : 0;

    // Pending assignments (not marked completed/reviewed)
    const pendingAssignments = assignmentResources
      .filter(r => !r.isCompleted && !r.submitted && !reviewedSet.has(r.id))
      .map(r => {
        const sub = courses.find(s => s.id === r.subjectId);
        const rawDue = r.dueDate || r.deadline || r.submissionDate || '';
        const dl = rawDue ? data.deadlineStatus(rawDue, false) : { label: 'Assigned', cls: 'stu-deadline-pill--upcoming' };
        return {
          id: r.id,
          kind: 'ASSIGNMENT',
          title: r.title || 'Assignment',
          subjectCode: sub ? (sub.code || sub.name) : 'Course',
          dueText: rawDue ? String(rawDue).split('T')[0] : (r.uploadedAt || 'No deadline'),
          statusLabel: dl.label,
          statusCls: dl.cls
        };
      });

    const upcomingQuizzes = quizResources
      .filter(r => {
        const rawDue = r.dueDate || r.deadline || '';
        if (!rawDue) return true;
        return Date.parse(`${String(rawDue).split('T')[0]}T23:59:59.999+05:30`) >= Date.now();
      })
      .map(r => {
        const sub = courses.find(s => s.id === r.subjectId);
        const rawDue = r.dueDate || r.deadline || '';
        return {
          id: r.id,
          kind: 'QUIZ',
          title: r.title || 'Quiz',
          subjectCode: sub ? (sub.code || sub.name) : 'Course',
          dueText: rawDue ? String(rawDue).split('T')[0] : 'Scheduled',
          statusLabel: 'Quiz',
          statusCls: 'stu-deadline-pill--today'
        };
      });

    const pendingTasks = [...upcomingQuizzes, ...pendingAssignments].slice(0, 5);
    const recentMaterials = materialResources
      .toSorted((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')))
      .slice(0, 4);

    // Highlighted Announcements & LMS Notifications
    const allNotifs = (typeof notificationService !== 'undefined' && notificationService.getNotifications)
      ? notificationService.getNotifications(user)
      : [];
    const lmsHighlights = allNotifs
      .filter(n => ['COLLEGE_ANNOUNCEMENT', 'TIMETABLE_CHANGE', 'QUIZ_PUBLISHED', 'QUIZ_DEADLINE_REMINDER', 'EXAM_FORM_RELEASED'].includes(n.category) || !n.isRead)
      .slice(0, 3);
    const displayNotifs = lmsHighlights.length > 0 ? lmsHighlights : allNotifs.slice(0, 3);

    const coursesValue = data.loading.lms
      ? (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>)
      : (data.errors.lms ? (<><span className="stu-stat-value--unavailable">Unavailable</span></>) : `${courses.length}`);
    const assignValue = data.loading.lms
      ? (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>)
      : (data.errors.lms ? (<><span className="stu-stat-value--unavailable">Unavailable</span></>) : `${pendingAssignments.length}`);
    const quizValue = data.loading.lms
      ? (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>)
      : (data.errors.lms ? (<><span className="stu-stat-value--unavailable">Unavailable</span></>) : `${upcomingQuizzes.length}`);
    const materialsValue = data.loading.lms
      ? (<><span style={{fontSize: "0.95rem", color: "#64748B"}}>Loading...</span></>)
      : (data.errors.lms ? (<><span className="stu-stat-value--unavailable">Unavailable</span></>) : `${materialResources.length}`);

    return (<><section className="stu-banner stu-lms-banner stu-lms-hero" aria-label="Student LMS Learning Space">
        <div className="stu-banner-copy">
          <div style={{display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px"}}>
            <span className="stu-banner-eyebrow" style={{marginBottom: "0"}}>STUDENT LMS</span>
            {[semText, deptText].filter(Boolean).length > 0 ? (<><span className="stu-snapshot-chip">{String([semText, deptText].filter(Boolean).join(' · '))}</span></>) : ''}
          </div>
          <h1 className="stu-banner-title" style={{marginBottom: "2px"}}>Welcome back, {firstName}</h1>
          <p className="stu-banner-desc">
            Manage enrolled courses, study materials, assignments, quizzes, and your class timetable in one compact view.
          </p>
        </div>
        <div className="stu-lms-quick-actions" role="group" aria-label="LMS Quick Links">
          <a
            href="#/attendance-history"
            className="stu-lms-quick-pill stu-lms-quick-pill--erp"
            onClick={event => { if (!router.openAttendanceFromLms(event.nativeEvent)) event.preventDefault() }}
          >
            <Icon name="clipboard-check" style={{width: "15px", height: "15px"}} aria-hidden="true" />
            <span>Attendance Record</span>
          </a>
          <a
            href="#/timetable"
            className="stu-lms-quick-pill"
            onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return true; router.navigateTo('timetable'); event.preventDefault() }}
          >
            <Icon name="calendar" style={{width: "15px", height: "15px"}} aria-hidden="true" />
            <span>Class Timetable</span>
          </a>
          <button type="button" className="stu-lms-quick-pill" onClick={() => { router.openStudentLmsSection('lab') }}>
            <Icon name="flask-conical" style={{width: "15px", height: "15px"}} aria-hidden="true" />
            <span>Lab Resources</span>
          </button>
        </div>
      </section>

      {data.errors.lms ? (<><div className="stu-state-box stu-state-box--error" style={{marginBottom: "14px"}}>
          <p style={{margin: "0 0 10px", fontWeight: "700"}}>Unable to load courses and learning resources.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { data.retryLms() }}>
            <Icon name="refresh-cw" style={{width: "14px", height: "14px"}} aria-hidden="true" /> Retry
          </button>
        </div></>) : ''}


      <section className="stu-stats-grid" aria-label="LMS Summary Statistics">
        <StudentStatistic variant="teal" label="Enrolled Courses" icon="book-open"
          value={coursesValue} note={<>Active semester courses</>}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.openStudentLmsSection('courses') }}>
            <span>Open My Courses</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>

        <StudentStatistic variant="lavender" label="Pending Assignments" icon="clipboard-list"
          value={assignValue} note={<>{assignmentResources.length} published total</>}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.openStudentLmsSection('assignments') }}>
            <span>View Assignments</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>

        <StudentStatistic variant="mint" label="Upcoming Quizzes" icon="help-circle"
          value={quizValue} note={upcomingQuizzes.length === 0 ? 'No active quizzes' : 'Assessments due'}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.openStudentLmsSection('quizzes') }}>
            <span>Open Quizzes</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>

        <StudentStatistic variant="gold" label="Study Materials" icon="files"
          value={materialsValue} note={<>Books, notes, tutes &amp; videos</>}>
          <button type="button" className="stu-stat-btn" onClick={() => { router.openStudentLmsSection('materials') }}>
            <span>Browse Library</span>
            <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
          </button>
        </StudentStatistic>
      </section>


      <section className="stu-panel stu-lms-progress-panel" aria-label="Learning Progress">
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "6px"}}>
          <label htmlFor="stu-lms-overall-progress" style={{fontSize: "0.86rem", fontWeight: "800", color: "#071D49", display: "inline-flex", alignItems: "center", gap: "6px", margin: "0"}}>
            <Icon name="trending-up" style={{width: "16px", height: "16px", color: "#0F766E"}} aria-hidden="true" />
            Learning Progress ({reviewedCount} of {totalResCount} resources reviewed)
          </label>
          <span style={{fontSize: "0.84rem", fontWeight: "800", color: "#0F766E"}}>{progressPct}%</span>
        </div>
        <progress id="stu-lms-overall-progress" className="stu-lms-progress" defaultValue={progressPct} max="100"></progress>
      </section>

      <div className="stu-panels-grid">
        <div className="stu-panel-col">

          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="book-open" aria-hidden="true" />
                Enrolled Courses ({courses.length})
              </h2>
              <button type="button" className="stu-link-btn" onClick={() => { router.openStudentLmsSection('courses') }}>
                <span>All Courses</span>
                <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
              </button>
            </div>
            {data.loading.lms ? (<><div className="stu-state-box">Loading courses...</div></>) : (courses.length === 0 ? (<><div className="stu-state-box">No enrolled courses found for your department and semester.</div></>) : (<><div className="stu-courses-grid">
                {courses.slice(0, 6).map(sub => {
                  const subRes = resources.filter(r => r.subjectId === sub.id);
                  const subRev = subRes.filter(r => reviewedSet.has(r.id)).length;
                  return (<Fragment key={sub.id}><article className="stu-course-card">
                      <div>
                        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "4px"}}>
                          <span className="stu-file-badge">{String(sub.code || 'SUB')}</span>
                          <span style={{fontSize: "0.74rem", fontWeight: "600", color: "#64748B"}}>Sem {String(sub.semester || '—')}</span>
                        </div>
                        <h3 style={{margin: "0 0 4px", fontSize: "0.92rem", fontWeight: "800", color: "#071D49"}}>{String(sub.name || 'Course')}</h3>
                        <div style={{fontSize: "0.75rem", color: "#0F766E", fontWeight: "700"}}>
                          {subRes.length} Resources{subRes.length > 0 ? ` · ${subRev}/${subRes.length} Reviewed` : ''}
                        </div>
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" style={{width: "100%", justifyContent: "center"}} onClick={() => { router.openStudentLmsSection('courses', { subjectId: String(sub.id) }) }}>
                        <span>Open Course</span>
                      </button>
                    </article></Fragment>);
                })}
              </div></>))}
          </section>


          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="folder-open" aria-hidden="true" />
                Recent Study Materials
              </h2>
              <button type="button" className="stu-link-btn" onClick={() => { router.openStudentLmsSection('materials') }}>
                <span>View All</span>
                <Icon name="arrow-right" style={{width: "14px", height: "14px"}} aria-hidden="true" />
              </button>
            </div>
            {data.loading.lms ? (<><div className="stu-state-box">Loading study materials...</div></>) : (recentMaterials.length === 0 ? (<><div className="stu-state-box" style={{padding: "14px"}}>No study materials uploaded yet for your courses.</div></>) : (<><div className="stu-activity-list">
                {recentMaterials.map(r => {
                  const fInfo = data.fileBadge(r);
                  const sub = courses.find(s => s.id === r.subjectId);
                  return (<Fragment key={r.id}><div className="stu-deadline-item">
                      <div style={{minWidth: "0", flex: "1"}}>
                        <div style={{display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px"}}>
                          <span className="stu-file-badge">{String(fInfo.label)}</span>
                          <span style={{fontSize: "0.73rem", color: "#0F766E", fontWeight: "700"}}>{String(sub ? (sub.code || sub.name) : (r.laboratoryName || 'Resource'))}</span>
                        </div>
                        <strong style={{display: "block", fontSize: "0.84rem", color: "#071D49"}}>{String(r.title || 'Learning Resource')}</strong>
                      </div>
                      <div style={{display: "flex", gap: "6px", flexShrink: "0"}}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { learning.openResourceModal(String(r.id)) }}>Open</button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => { learning.downloadResource(String(r.id)) }}>Download</button>
                      </div>
                    </div></Fragment>);
                })}
              </div></>))}
          </section>
        </div>

        <div className="stu-panel-col">

          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="clipboard-list" aria-hidden="true" />
                Pending Assignments &amp; Quizzes
              </h2>
              <button type="button" className="stu-link-btn" onClick={() => { router.openStudentLmsSection('assignments') }}>
                <span>View All</span>
              </button>
            </div>
            {data.loading.lms ? (<><div className="stu-state-box">Checking deadlines...</div></>) : (pendingTasks.length === 0 ? (<><div className="stu-state-box" style={{padding: "14px"}}>All caught up — no pending assignments or upcoming quizzes.</div></>) : (<><div className="stu-activity-list">
                {pendingTasks.map(item => (<Fragment key={item.id}><div className="stu-deadline-item">
                    <div style={{minWidth: "0", flex: "1"}}>
                      <strong style={{display: "block", fontSize: "0.84rem", color: "#071D49"}}>{String(item.title)}</strong>
                      <span style={{display: "block", fontSize: "0.74rem", color: "#64748B"}}>{String(item.subjectCode)} · Due {String(item.dueText)}</span>
                    </div>
                    <span className={`stu-deadline-pill ${item.statusCls}`}>{String(item.statusLabel)}</span>
                  </div></Fragment>))}
              </div></>))}
          </section>


          <section className="stu-panel">
            <div className="stu-panel-header">
              <h2 className="stu-panel-title">
                <Icon name="megaphone" aria-hidden="true" />
                Announcements &amp; Notifications
              </h2>
              <button type="button" className="stu-link-btn" onClick={() => { router.navigateTo('notifications') }}>
                <span>All Notices</span>
              </button>
            </div>
            {displayNotifs.length === 0 ? (<><div className="stu-state-box" style={{padding: "14px"}}>No active announcements or notifications.</div></>) : (<><div className="stu-activity-list">
                {displayNotifs.map(n => (<Fragment key={n.id}><button type="button" className="stu-activity-item" onClick={() => { router.handleNotificationClick(String(n.id), String(n.relatedModule || '')) }}>
                    <Icon name={n.isRead ? 'bell' : 'bell-ring'} style={{width: "16px", height: "16px", color: "var(--workspace-primary)", marginTop: "2px", flexShrink: "0"}} aria-hidden="true" />
                    <span style={{minWidth: "0", flex: "1"}}>
                      <strong style={{display: "block", fontSize: "0.83rem", color: "#071D49"}}>{String(n.title || 'Announcement')}</strong>
                      <span style={{display: "block", fontSize: "0.76rem", color: "#475569", marginTop: "1px"}}>{String(n.message || '')}</span>
                    </span>
                  </button></Fragment>))}
              </div></>)}
          </section>


        </div>
      </div>

      <div className="stu-timetable-full">
        {<TimetablePanel data={data} />}
      </div></>);
}
