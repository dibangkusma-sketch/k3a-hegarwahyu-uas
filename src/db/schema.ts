import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface WorkDaysMap {
  mon: boolean;
  tue: boolean;
  wed: boolean;
  thu: boolean;
  fri: boolean;
  sat: boolean;
  sun: boolean;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminAccounts = pgTable('admin_accounts', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const positions = pgTable('positions', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  department: text('department').notNull(),
  dailyRate: integer('daily_rate').notNull(),
  lateDeductionPerIncident: integer('late_deduction_per_incident').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  positionId: integer('position_id')
    .references(() => positions.id)
    .notNull(),
  dailyRateOverride: integer('daily_rate_override'),
  phone: text('phone').notNull().default(''),
  address: text('address').notNull().default(''),
  joinDate: text('join_date').notNull(), // YYYY-MM-DD
  status: text('status').notNull().default('active'), // active | inactive
  bankName: text('bank_name').notNull().default(''),
  bankAccount: text('bank_account').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workScheduleSettings = pgTable('work_schedule_settings', {
  id: serial('id').primaryKey(),
  companyName: text('company_name').notNull().default('NusaHR Enterprise'),
  workStartTime: text('work_start_time').notNull().default('08:00'),
  workEndTime: text('work_end_time').notNull().default('17:00'),
  lateToleranceMinutes: integer('late_tolerance_minutes').notNull().default(15),
  lateDeductionEnabled: boolean('late_deduction_enabled').notNull().default(true),
  defaultLateDeductionAmount: integer('default_late_deduction_amount').notNull().default(25000),
  workDays: jsonb('work_days')
    .$type<WorkDaysMap>()
    .notNull()
    .default({
      mon: true,
      tue: true,
      wed: true,
      thu: true,
      fri: true,
      sat: false,
      sun: false,
    }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const attendanceLogs = pgTable(
  'attendance_logs',
  {
    id: serial('id').primaryKey(),
    employeeId: integer('employee_id')
      .references(() => employees.id, { onDelete: 'cascade' })
      .notNull(),
    workDate: text('work_date').notNull(), // YYYY-MM-DD
    clockInAt: timestamp('clock_in_at').notNull(),
    clockInPhoto: text('clock_in_photo').notNull(),
    clockInNote: text('clock_in_note').notNull().default(''),
    clockOutAt: timestamp('clock_out_at'),
    clockOutPhoto: text('clock_out_photo'),
    clockOutNote: text('clock_out_note').notNull().default(''),
    isLate: boolean('is_late').notNull().default(false),
    lateMinutes: integer('late_minutes').notNull().default(0),
    dailyRateSnapshot: integer('daily_rate_snapshot').notNull(),
    lateDeductionSnapshot: integer('late_deduction_snapshot').notNull().default(0),
    status: text('status').notNull().default('present'), // present | late
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_employee_date_idx').on(table.employeeId, table.workDate),
  ],
);

export const leaveRequests = pgTable('leave_requests', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  leaveType: text('leave_type').notNull(), // cuti_tahunan | sakit | izin
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  totalDays: integer('total_days').notNull().default(1),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'), // pending | approved | rejected
  adminNote: text('admin_note').notNull().default(''),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payrollRuns = pgTable('payroll_runs', {
  id: serial('id').primaryKey(),
  periodLabel: text('period_label').notNull(),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  endDate: text('end_date').notNull(), // YYYY-MM-DD
  status: text('status').notNull().default('draft'), // draft | finalized
  totalAmount: integer('total_amount').notNull().default(0),
  finalizedAt: timestamp('finalized_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payrollItems = pgTable('payroll_items', {
  id: serial('id').primaryKey(),
  payrollRunId: integer('payroll_run_id')
    .references(() => payrollRuns.id, { onDelete: 'cascade' })
    .notNull(),
  employeeId: integer('employee_id')
    .references(() => employees.id, { onDelete: 'cascade' })
    .notNull(),
  employeeName: text('employee_name').notNull(),
  employeeCode: text('employee_code').notNull(),
  positionTitle: text('position_title').notNull(),
  daysPresent: integer('days_present').notNull(),
  lateCount: integer('late_count').notNull(),
  dailyRate: integer('daily_rate').notNull(),
  grossPay: integer('gross_pay').notNull(),
  totalDeduction: integer('total_deduction').notNull(),
  netPay: integer('net_pay').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const positionsRelations = relations(positions, ({ many }) => ({
  employees: many(employees),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  position: one(positions, {
    fields: [employees.positionId],
    references: [positions.id],
  }),
  attendanceLogs: many(attendanceLogs),
  leaveRequests: many(leaveRequests),
  payrollItems: many(payrollItems),
}));

export const attendanceLogsRelations = relations(attendanceLogs, ({ one }) => ({
  employee: one(employees, {
    fields: [attendanceLogs.employeeId],
    references: [employees.id],
  }),
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(employees, {
    fields: [leaveRequests.employeeId],
    references: [employees.id],
  }),
}));

export const payrollRunsRelations = relations(payrollRuns, ({ many }) => ({
  items: many(payrollItems),
}));

export const payrollItemsRelations = relations(payrollItems, ({ one }) => ({
  payrollRun: one(payrollRuns, {
    fields: [payrollItems.payrollRunId],
    references: [payrollRuns.id],
  }),
  employee: one(employees, {
    fields: [payrollItems.employeeId],
    references: [employees.id],
  }),
}));
