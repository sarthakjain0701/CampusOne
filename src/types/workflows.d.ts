// Call contracts for the existing forms and service-to-service operations.
// Text form fields can carry numbers as strings until the service parses them.
type NumericInput = number | string
interface RosterInput extends Record<string, unknown> {
  name: string; email?: string; firstName: string; registrationNumber: string
  rollNumber: string; enrollmentNumber?: string; enrollmentYear: NumericInput
  department: string; programme?: string; semester?: NumericInput; status?: string
  phone?: string; section?: string; batch?: string; branch?: string; academicYear?: string
}
interface StaffInput extends Record<string, unknown> {
  name: string; employeeId: string; department: string; email: string
  staffRole?: string; qualification?: string; specialization?: string
  designation?: string; phone?: string; status?: string
}
interface UserInput extends Record<string, unknown> {
  name: string; email: string; role: string; status?: string; department?: string
  employeeId?: string; rollNumber?: string; rollNo?: string; registrationNumber?: string
  designation?: string; semester?: NumericInput; section?: string; batch?: string
}
interface UserPageRequest {
  limit?: number; forceRefresh?: boolean; roleFilter?: string
  lastDocs?: Partial<Record<'admins'|'faculties'|'students',QueryDocument | null>> | null
}
interface AttendanceAssignmentInput {
  academicYear: string; departmentId: string; semester: NumericInput
  classId: string; subjectId: string; facultyId: string; timetableId: string
}
interface AttendanceFilters {
  academicYear?: string; classId: string; subjectId?: string; dateFrom?: string; dateTo?: string
}
interface ResourceUpload {
  fileUrl: string; storagePath: string; fileName: string; fileSize: number; mimeType: string
}
interface ResourceInput extends Partial<ResourceUpload> {
  title: string; subjectId: string; resourceType: string; description?: string
  facultyId?: string; uploadedBy?: string; dueDate?: string; semester?: NumericInput
  academicYear?: string; status?: string; laboratoryName?: string; department?: string
}
interface CampusNotification {
  title: string; message: string; recipientId?: string; recipientUid?: string | null
  recipientRole?: string; recipientEmail?: string | null; type?: string; category?: string
  relatedModule?: string; priority?: string; createdAt?: string; conditionActive?: boolean
  forceOverwrite?: boolean; subjectId?: string
}
interface LeaveAttachment {contentType: string; fileName: string; sizeBytes: number; storagePath?: string}
interface LeaveRequest {
  applicationId?: string; leaveType: string; fromDate: string; toDate: string
  dayMode?: string; periodKey?: string; department?: string; reason: string
  supportingDocument?: LeaveAttachment | null
}
interface BalanceRecord {
  id: string; facultyUid?: string; periodKey?: string
  categories?: Record<string,{remaining:number; entitlement:number; used:number; pending?:number}>
}
interface LabReportInput {
  laboratoryId?:string; laboratoryName?:string; category:string
  title:string; description:string; priority?:string
}
interface ExamPeriodInput {
  name:string; startDate:string; endDate:string; semester?:NumericInput; academicYear?:string; status?:string
}
interface ExamFormInput {
  examId:string; studentId:string; studentEmail?:string; selectedSubjectIds?:string[]
}
interface ResultInput {
  studentId:string; subjectId:string; semester:NumericInput; sectionId?:string
  marks:NumericInput; maxMarks?:NumericInput; academicYear?:string; grade?:string; credits?:NumericInput; status?:string
}
interface QuizQuestionInput {
  id?:string; type?:string; prompt?:string; question?:string; text?:string
  marks?:NumericInput; options?:string[]; correctOptionIndex?:number; explanation?:string
}
interface QuizInput {
  quizId?:string; title:string; instructions?:string; description?:string
  semester:NumericInput; subjectId:string; subjectCode?:string; subjectName?:string
  academicYear?:string; department:string; programme?:string; section?:string
  questions:QuizQuestionInput[]; publishNow?:boolean; deadlineIstInput?:string
  deadlineEpochMs?:number; passingMarks?:NumericInput; negativeMarking?:NumericInput; durationMinutes?:NumericInput
}
interface StoredAttempt<TTime> {
  quizId:string; quizTitle:string; subjectId:string; subjectCode:string; subjectName:string
  studentUid:string; studentEmail:string; studentName:string; programme:string; department:string
  semester:number; section:string; quizVersion:number; quizDeadlineEpochMs:number
  answers:Record<string,number>; status:string; submittedAt:TTime
}
interface PromotionInput {
  id?:string; programme:string; department?:string; academicYear:string; targetAcademicYear:string
  scheduledPromotionDate:string; currentSemester:NumericInput; targetSemester:NumericInput
  maxSemesters?:number; minAttendanceRequired?:NumericInput; backlogPolicy?:string
}
interface HolidayInput {
  date:string; name:string; type:string; description?:string; academicYear?:string; status?:string
}
interface CalendarEvent {
  summary?:string; id?:string; start?:{date?:string; dateTime?:string}; end?:{date?:string; dateTime?:string}
  description?:string
}
interface LibraryLoan { status:string; dueDate:string | Date; issueDate?:string | Date }
interface LibraryFineCalculation { overdueDays:number; fineAmount:number }
interface BookInput { title:string; author:string; isbn?:string; category?:string; availableCopies?:number; totalCopies?:number }
