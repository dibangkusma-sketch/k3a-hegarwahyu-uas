export interface WorkDaysMap {
  mon: boolean;
  tue: boolean;
  wed: boolean;
  thu: boolean;
  fri: boolean;
  sat: boolean;
  sun: boolean;
}

export interface AuthUser {
  id: number;
  role: 'admin' | 'employee';
  name: string;
  email: string;
  employeeCode?: string;
  positionTitle?: string;
}

export interface PositionDTO {
  id: number;
  title: string;
  department: string;
  dailyRate: number;
  lateDeductionPerIncident: number;
  createdAt: string;
}

export interface EmployeeDTO {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  positionId: number;
  positionTitle: string;
  department: string;
  positionDailyRate: number;
  dailyRateOverride: number | null;
  effectiveDailyRate: number;
  lateDeductionPerIncident: number;
  phone: string;
  address: string;
  joinDate: string;
  status: 'active' | 'inactive';
  bankName: string;
  bankAccount: string;
  createdAt: string;
}

export interface WorkScheduleDTO {
  id: number;
  companyName: string;
  workStartTime: string;
  workEndTime: string;
  lateToleranceMinutes: number;
  lateDeductionEnabled: boolean;
  defaultLateDeductionAmount: number;
  workDays: WorkDaysMap;
  updatedAt: string;
}

export interface AttendanceLogDTO {
  id: number;
  employeeId: number;
  employeeName?: string;
  employeeCode?: string;
  positionTitle?: string;
  workDate: string;
  clockInAt: string;
  clockInPhoto: string;
  clockInNote: string;
  clockOutAt: string | null;
  clockOutPhoto: string | null;
  clockOutNote: string;
  isLate: boolean;
  lateMinutes: number;
  dailyRateSnapshot: number;
  lateDeductionSnapshot: number;
  status: 'present' | 'late';
}

export interface LeaveRequestDTO {
  id: number;
  employeeId: number;
  employeeName?: string;
  employeeCode?: string;
  positionTitle?: string;
  leaveType: 'cuti_tahunan' | 'sakit' | 'izin';
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PayrollItemDTO {
  id?: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  daysPresent: number;
  lateCount: number;
  dailyRate: number;
  grossPay: number;
  totalDeduction: number;
  netPay: number;
}

export interface PayrollRunDTO {
  id: number;
  periodLabel: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'finalized';
  totalAmount: number;
  finalizedAt: string | null;
  createdAt: string;
  items: PayrollItemDTO[];
}

export interface EssDashboardDTO {
  employee: EmployeeDTO;
  schedule: WorkScheduleDTO;
  todayDate: string;
  todayAttendance: AttendanceLogDTO | null;
  monthSummary: {
    monthKey: string;
    daysPresent: number;
    lateCount: number;
    grossPay: number;
    totalDeduction: number;
    netPay: number;
  };
  recentLeaves: LeaveRequestDTO[];
}
