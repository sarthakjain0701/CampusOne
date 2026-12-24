import type { AttendanceSummary } from '../types/academic'

export const AttendanceCalculator = {
  calculateAttendance(presentCount: unknown, totalCount: unknown): AttendanceSummary {
    const present = Number(presentCount) || 0;
    const total = Number(totalCount) || 0;

    if (total <= 0) {
      return {
        total: 0,
        present: 0,
        absent: 0,
        percentage: 100,
        status: 'GOOD'
      };
    }

    const absent = total - present;
    const percentage = Math.round((present / total) * 100);
    const status = percentage >= 75 ? 'GOOD' : 'WARNING';

    return {
      total,
      present,
      absent,
      percentage,
      status
    };
  }
};
