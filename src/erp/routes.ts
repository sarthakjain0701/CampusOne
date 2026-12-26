export const erpRoutes = ['departments', 'classes', 'subjects', 'assignments', 'students', 'faculty', 'admin-management', 'profile', 'change-password', 'mark-attendance', 'attendance-history', 'leave-management', 'leave-approvals', 'admin-leave-management', 'laboratory', 'lab-problem-report', 'my-lab-reports', 'admin-lab-reports', 'notifications', 'settings', 'digital-id', 'holiday-calendar', 'hall-ticket', 'exam-form', 'exam-form-management', 'exam-results', 'mid-term-marks', 'reports', 'timetable'] as const
export type ErpRoute = typeof erpRoutes[number]
export function isErpRoute(route:string): route is ErpRoute {
  return erpRoutes.some(id => id === route)
}
