import {SettingsDenied,PageNotFound} from '../modules/RouteMessages'
import { LearningPage } from '../modules/LearningPage'
import { QuizView } from '../modules/QuizView'
import { LibrarySettingsView } from '../modules/LibrarySettingsView'
import { LibraryReportsView } from '../modules/LibraryPlaceholderViews'
import { LibraryReservationsView } from '../modules/LibraryPlaceholderViews'
import { LibraryFinesView } from '../modules/LibraryPlaceholderViews'
import { LibraryMembersView } from '../modules/LibraryPlaceholderViews'
import { LibraryCirculationView } from '../modules/LibraryCirculationView'
import { LibraryBooksView } from '../modules/LibraryBooksView'
import { LibraryView } from '../modules/LibraryView'
import { AdminDashboard, AdminData } from './AdminDashboard'
import { LabAssistantDashboard, LabAssistantData } from './LabAssistantDashboard'
import { LibrarianDashboard, LibrarianData } from './LibrarianDashboard'
import { FacultyDashboard, FacultyData } from './FacultyDashboard'
import { StudentDashboard, StudentData } from './StudentDashboard'
import { useLayoutEffect, useRef } from 'react'
import { router, type Screen } from '../routing/router'
import { LegacyViewHost } from '../compatibility/LegacyViewHost'

import { isErpRoute, type ErpRoute } from '../erp/routes'
import { DepartmentsView } from '../erp/DepartmentsView'
import { ClassesView } from '../erp/ClassesView'
import { SubjectsView } from '../erp/SubjectsView'
import { AssignmentsView } from '../erp/AssignmentsView'
import { StudentsView } from '../erp/StudentsView'
import { FacultyView } from '../erp/FacultyView'
import { AdminManagementView } from '../erp/AdminManagementView'
import { ProfileView, resetProfile } from '../erp/ProfileView'
import { ChangePasswordView } from '../erp/ChangePasswordView'
import { MarkAttendanceView } from '../erp/MarkAttendanceView'
import { AttendanceHistoryView, resetStudentHistory } from '../erp/AttendanceHistoryView'
import { FacultyLeaveView } from '../erp/FacultyLeaveView'
import { LeaveApprovalView } from '../erp/LeaveApprovalView'
import { AdminLeaveView } from '../erp/AdminLeaveView'
import { LaboratoryView } from '../erp/LaboratoryView'
import { LabProblemReportView } from '../erp/LabProblemReportView'
import { MyLabReportsView } from '../erp/MyLabReportsView'
import { AdminLabReportsView } from '../erp/AdminLabReportsView'
import { NotificationsView } from '../erp/NotificationsView'
import { SettingsView } from '../erp/SettingsView'
import { DigitalIdView } from '../erp/DigitalIdView'
import { HolidayCalendarView } from '../erp/HolidayCalendarView'
import { HallTicketView } from '../erp/HallTicketView'
import { ExamFormView } from '../erp/ExamFormView'
import { ExamFormManagementView } from '../erp/ExamFormManagementView'
import { ExamResultsView } from '../erp/ExamResultsView'
import { MidTermMarksView } from '../erp/MidTermMarksView'
import { ReportsView } from '../erp/ReportsView'
import { TimetableView } from '../erp/TimetableView'
const pages = { 'timetable':TimetableView, 'reports':ReportsView, 'mid-term-marks':MidTermMarksView, 'exam-results':ExamResultsView, 'exam-form-management':ExamFormManagementView, 'exam-form':ExamFormView, 'hall-ticket':HallTicketView, 'holiday-calendar':HolidayCalendarView, 'digital-id':DigitalIdView, 'settings':SettingsView, 'notifications':NotificationsView, 'admin-lab-reports':AdminLabReportsView, 'my-lab-reports':MyLabReportsView, 'lab-problem-report':LabProblemReportView, 'laboratory':LaboratoryView, 'admin-leave-management':AdminLeaveView, 'leave-approvals':LeaveApprovalView, 'leave-management':FacultyLeaveView, 'attendance-history':AttendanceHistoryView, 'mark-attendance':MarkAttendanceView, 'change-password':ChangePasswordView, 'profile':ProfileView, 'admin-management':AdminManagementView, 'faculty':FacultyView, 'students':StudentsView, 'assignments':AssignmentsView, departments:DepartmentsView, classes:ClassesView, subjects:SubjectsView } satisfies Record<ErpRoute,React.ComponentType<{screen:Screen}>>

window.DashboardAdmin = new AdminData()
let labassistant = new LabAssistantData()
let librarian = new LibrarianData()
let faculty = new FacultyData()
window.DashboardStudent = new StudentData()

export function retireDashboards() {
  resetProfile()
  resetStudentHistory()
  window.DashboardAdmin.retired = true
  window.DashboardAdmin = new AdminData()
  labassistant.retired = true
  labassistant = new LabAssistantData()
  librarian.retired = true
  librarian = new LibrarianData()
  faculty.retired = true
  faculty = new FacultyData()
  window.DashboardStudent.retired = true
  window.DashboardStudent = new StudentData()
}

function Dashboard({screen}: {screen:Screen}) {
  switch (screen.user.role) {
    case 'ADMIN': return <AdminDashboard screen={screen} />
    case 'LAB_ASSISTANT': return <LabAssistantDashboard screen={screen} data={labassistant} />
    case 'LIBRARIAN': return <LibrarianDashboard screen={screen} data={librarian} />
    case 'FACULTY': return <FacultyDashboard screen={screen} data={faculty} />
    case 'STUDENT': return <StudentDashboard screen={screen} />
  }
}

const remainingPages = {
  '__access_denied_settings__': SettingsDenied,
  'digital-learning': LearningPage,
  'quizzes': QuizView,
  'library': LibraryView,
  'library-books': LibraryBooksView,
  'library-circulation': LibraryCirculationView,
  'library-members': LibraryMembersView,
  'library-fines': LibraryFinesView,
  'library-reservations': LibraryReservationsView,
  'library-reports': LibraryReportsView,
  'library-settings': LibrarySettingsView,
} satisfies Record<string,React.ComponentType<{screen:Screen}>>

function isRemaining(route:string):route is keyof typeof remainingPages {
  return Object.hasOwn(remainingPages,route)
}

function pageFor(route:string) {
  if(isErpRoute(route))return pages[route]
  if(isRemaining(route))return remainingPages[route]
  if(route==='dashboard'||route==='library-dashboard'||route.startsWith('admin-category/'))return Dashboard
  return PageNotFound
}

export function RouteContent({screen,className}: {screen:Screen; className:string}) {
  const {content} = screen
  const committed = useRef<Screen['content'] | null>(null)
  useLayoutEffect(() => {
    if (content.html === null && committed.current !== content) {
      committed.current = content
      router.postRenderView()
    }
  },[content])
  if (content.html !== null) return <LegacyViewHost className={className} content={content} />
  const Page = pageFor(screen.route)
  return <main className={className} id="view-container"><Page key={screen.user.uid} screen={screen} /></main>
}
