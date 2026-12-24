// Projections of existing service records. Firestore document IDs are
// attached by the reader, not extra fields written to the database.
export type WithId<T> = T & { id: string }
export type PortalRole = 'ADMIN' | 'FACULTY' | 'LAB_ASSISTANT' | 'LIBRARIAN' | 'STUDENT'

export interface PortalSession {
  uid: string
  email: string | null
  name: string
  role: PortalRole
  active: boolean
  mustChangePassword: boolean
}

export interface StudentProfile {
  name: string
  email: string
  department: string
  status: string
  semester: number | string
  role?: 'STUDENT'
  programme?: string
  section?: string
  registrationNumber?: string
  registrationNo?: string
  rollNumber?: string
  rollNo?: string
  classId?: string
  enrolledSubjects?: string[]
}

export interface FacultyProfile {
  name: string
  email: string
  employeeId: string
  department: string
  status: string
  role: 'FACULTY' | 'LAB_ASSISTANT' | 'LIBRARIAN'
  assignedSubjects?: string[]
}

export interface Department {
  code: string
  name: string
  hod?: string
  status: string
}

export interface AcademicClass {
  name: string
  department: string
  semester: number
  section: string
  academicYear?: string
  status: string
}

export interface Subject {
  name: string
  code: string
  department: string
  semester: number
  credits?: number
  status: string
}

// assignmentService and attendanceService write ISO strings for these fields.
export interface FacultyAssignment {
  facultyId: string
  subjectId: string
  classId: string
  academicYear: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface AttendanceRecord {
  studentId: string
  studentEmail?: string
  facultyId: string | null
  subjectId: string
  classId: string
  semester: number | null
  academicYear: string | null
  date: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface AttendanceSummary {
  total: number
  present: number
  absent: number
  percentage: number
  status: 'GOOD' | 'WARNING'
}

// Only the public quiz fields used for eligibility and scheduling.
export interface QuizSchedule {
  quizId: string
  status: string
  subjectId: string
  department: string
  semester: number
  programme?: string | null
  section?: string | null
  allowCohortFallback?: boolean
  deadlineEpochMs: number
  publishedAtEpochMs: number | null
  publishedAt: string | null
}

// examResultService uses date-only strings, including a nullable publication date.
export interface ExamResult {
  id: string
  studentId: string
  semester: number
  academicYear: string
  subjectId: string
  marks: number
  maxMarks: number
  grade: string
  credits: number
  status: string
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

// The caller supplies the SDK timestamp (read) or server sentinel (write).
// LeaveService also supports an ISO fallback and pending reads can be null.
export interface LeaveApplication<TTimestamp> {
  applicationId: string
  applicantUid: string
  applicantEmail: string
  leaveType: string
  fromDate: string
  toDate: string
  dayMode: string
  periodKey: string
  chargeableDays: number
  status: string
  submittedAt: TTimestamp | string | null
  updatedAt: TTimestamp | string | null
}

export interface LeaveNotification {
  id: string
  category: string
  applicationId: string
  recipientUid: string
  recipientEmail: string
  recipientRole: 'FACULTY'
  title: string
  message: string
  relatedModule: 'leave-management'
  createdAt: string
  isRead: boolean
}
