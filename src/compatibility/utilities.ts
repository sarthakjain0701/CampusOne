import { Validation } from '../utils/validation'
import { AttendanceCalculator } from '../utils/attendanceCalculator'
import { QRGenerator } from '../utils/qrGenerator'
import { AcademicYear } from '../utils/academicYear'

declare global {
  interface Window {
    Validation: typeof Validation
    AttendanceCalculator: typeof AttendanceCalculator
    QRGenerator: typeof QRGenerator
    AcademicYear: typeof AcademicYear
  }
}

// Retire with the last classic callers. Nothing here mounts UI or initializes Firebase.
window.Validation = Validation
window.AttendanceCalculator = AttendanceCalculator
window.QRGenerator = QRGenerator
window.AcademicYear = AcademicYear
