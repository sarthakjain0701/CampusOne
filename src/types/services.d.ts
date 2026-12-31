// Global types for the ordered classic service scripts during migration.
type SessionUser = import('./academic').PortalSession
type Actor = Partial<SessionUser> & {
  id?: string; displayName?: string; userId?: string; studentId?: string; department?: string; semester?: number | string
  section?: string; programme?: string; employeeId?: string; registrationNumber?: string
  assignedSubjects?: string[]; classId?: string; status?: string
}
type AttendanceInput = Pick<import('./academic').AttendanceRecord,'studentId'|'status'> &
  Partial<import('./academic').AttendanceRecord>
type RowListener = (rows: DocumentFields[]) => void
interface ProvisionOptions {
  privateProfileData?: DocumentFields
  secondaryAuthOverride?: CompatAuth
  returnTempPassword?: boolean
  sendActivationEmail?: boolean
}
interface SubscriptionOptions<T> {
  scope?: string; uid?: string | null; viewId?: string | null; workspace?: string | null
  onData?: (snapshot:T) => void; onError?: (error:ServiceFailure) => void
}
interface SubscriptionEntry {
  key: string; scope: string; uid?: string | null; viewId?: string | null; workspace?: string | null
  generation: number; unsubscribe: Unsubscribe | null
}
interface ListenerHandlers<T> {onNext(data:T):void; onError(error: ServiceFailure):void}
interface LeaveDates {
  fromDate: string; toDate: string; dayMode?: string; weeklyHolidayDays?: number[]
  officialHolidays?: DocumentFields[]
}
interface ModalAction { text: string; className?: string; onClick: () => void }
interface CampusConfig {
  INSTITUTE_NAME: string
  APP_NAME: string
  APP_SHORT_NAME: string
  APP_FULL_NAME: string
  TAGLINE: string
  ROLES: { [R in 'ADMIN' | 'FACULTY' | 'STUDENT' | 'LAB_ASSISTANT' | 'LIBRARIAN']: R }
  ATTENDANCE_THRESHOLDS: { GOOD: number; WARNING: number }
  ACADEMIC_YEAR: string; FIREBASE_CONFIG: Record<string,string>; LOCAL_UAT_MODE?: boolean
  ENVIRONMENT?: 'local' | 'staging' | 'production'
  AUTH_EMULATOR_URL?: string; FIRESTORE_EMULATOR_HOST?: string; FIRESTORE_EMULATOR_PORT?: number
  QUIZ_WORKER_URL: string | null; LEAVE_WORKER_URL?: string | null; FCM_VAPID_PUBLIC_KEY: string | null
}
declare const PAMS_CONFIG: CampusConfig
declare const App: {currentView: string; renderMainLayout():void; getStudentWorkspace(): string | null}
declare const Validation: Window['Validation']
declare const AttendanceCalculator: Window['AttendanceCalculator']
declare const XLSX: {
  SSF: {parse_date_code(value:number): {y:number;m:number;d:number}|null; is_date(format:string):boolean}
  utils: {
    book_new():object; aoa_to_sheet(data:unknown[][]):DocumentFields
    book_append_sheet(book:object,sheet:object,name:string):void
    encode_cell(coord:{r:number;c:number}):string
    decode_range(range:string):{s:{r:number;c:number};e:{r:number;c:number}}
  }
  read(data:unknown,options:object):{SheetNames:string[];Sheets:Record<string,DocumentFields>}
  writeFile(book:object,filename:string):void
}
interface Window {
  firebase: CompatSDK
  db?: CompatDb
  getDashboardForRole(role: string | null | undefined): string | null
  ROLE_CONFIG: Record<string,{label:string;dashboard:string}>
  PAMS_CONFIG: CampusConfig
  MOCK_DATA: typeof MOCK_DATA
  ENV?: { GOOGLE_CALENDAR_API_KEY?: string; GOOGLE_CALENDAR_ID?: string }
  lucide?: {createIcons():void}
}
