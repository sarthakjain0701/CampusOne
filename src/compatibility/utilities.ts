import { Validation } from '../utils/validation'
import { AttendanceCalculator } from '../utils/attendanceCalculator'
import { QRGenerator } from '../utils/qrGenerator'

declare global {
  interface Window {
    Validation: typeof Validation
    AttendanceCalculator: typeof AttendanceCalculator
    QRGenerator: typeof QRGenerator
  }
}

// Retire with the last classic callers. Nothing here mounts UI or initializes Firebase.
window.Validation = Validation
window.AttendanceCalculator = AttendanceCalculator
window.QRGenerator = QRGenerator
