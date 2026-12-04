import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, count, desc, eq, gte, lte } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  adminAccounts,
  attendanceLogs,
  employees,
  leaveRequests,
  payrollItems,
  payrollRuns,
  positions,
  workScheduleSettings,
  type WorkDaysMap,
} from './src/db/schema.ts';
import {
  hashPassword,
  isValidEmail,
  isValidPhotoDataUrl,
  isValidYmdDate,
  SessionTokenPayload,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './src/server/security.ts';
import {
  calculateDaysInclusive,
  getJakartaDateString,
  getJakartaMonthString,
  getMonthStartEnd,
} from './src/lib/date.ts';
import { ensureDemoData } from './src/server/demo.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthedRequest extends Request {
  session?: SessionTokenPayload;
}

function getJakartaMinutesOfDay(date = new Date()): number {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const [h, m] = formatter.format(date).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function parseHHMMToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

async function ensureDefaultScheduleAndPositions() {
  const existingSchedules = await db.select().from(workScheduleSettings).limit(1);
  let schedule = existingSchedules[0];
  if (!schedule) {
    const inserted = await db
      .insert(workScheduleSettings)
      .values({
        companyName: 'NusaHR Enterprise',
        workStartTime: '08:00',
        workEndTime: '17:00',
        lateToleranceMinutes: 15,
        lateDeductionEnabled: true,
        defaultLateDeductionAmount: 25000,
        workDays: {
          mon: true,
          tue: true,
          wed: true,
          thu: true,
          fri: true,
          sat: false,
          sun: false,
        },
      })
      .returning();
    schedule = inserted[0];
  }

  const posCountRes = await db.select({ total: count() }).from(positions);
  if ((posCountRes[0]?.total ?? 0) === 0) {
    await db.insert(positions).values([
      {
        title: 'Staff Operasional',
        department: 'Operasional',
        dailyRate: 150000,
        lateDeductionPerIncident: 20000,
      },
      {
        title: 'Supervisor Lapangan',
        department: 'Operasional',
        dailyRate: 225000,
        lateDeductionPerIncident: 25000,
      },
      {
        title: 'Analis Keuangan & HR',
        department: 'Keuangan & SDM',
        dailyRate: 250000,
        lateDeductionPerIncident: 30000,
      },
    ]);
  }
  return schedule;
}

async function getScheduleOrDefault() {
  const rows = await db.select().from(workScheduleSettings).limit(1);
  if (rows[0]) return rows[0];
  return ensureDefaultScheduleAndPositions();
}

function requireSession(role: 'admin' | 'employee') {
  return async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    }
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (!payload || payload.role !== role) {
      return res.status(401).json({ error: 'Sesi kedaluwarsa atau tidak memiliki akses.' });
    }

    try {
      if (role === 'admin') {
        const rows = await db
          .select({ id: adminAccounts.id, email: adminAccounts.email, name: adminAccounts.name })
          .from(adminAccounts)
          .where(eq(adminAccounts.id, payload.sub))
          .limit(1);
        if (!rows[0]) {
          return res.status(401).json({ error: 'Akun admin tidak ditemukan.' });
        }
      } else {
        const rows = await db
          .select({ id: employees.id, status: employees.status })
          .from(employees)
          .where(eq(employees.id, payload.sub))
          .limit(1);
        if (!rows[0]) {
          return res.status(401).json({ error: 'Akun karyawan tidak ditemukan.' });
        }
        if (rows[0].status !== 'active') {
          return res.status(403).json({ error: 'Akun karyawan Anda sedang dinonaktifkan oleh manajemen.' });
        }
      }
      req.session = payload;
      next();
    } catch (err) {
      console.error('Auth verification error:', err);
      return res.status(500).json({ error: 'Gagal memverifikasi sesi pengguna.' });
    }
  };
}

function serializeEmployee(
  emp: typeof employees.$inferSelect,
  pos: typeof positions.$inferSelect,
) {
  return {
    id: emp.id,
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    email: emp.email,
    positionId: emp.positionId,
    positionTitle: pos.title,
    department: pos.department,
    positionDailyRate: pos.dailyRate,
    dailyRateOverride: emp.dailyRateOverride,
    effectiveDailyRate: emp.dailyRateOverride ?? pos.dailyRate,
    lateDeductionPerIncident: pos.lateDeductionPerIncident,
    phone: emp.phone,
    address: emp.address,
    joinDate: emp.joinDate,
    status: emp.status as 'active' | 'inactive',
    bankName: emp.bankName,
    bankAccount: emp.bankAccount,
    createdAt: emp.createdAt.toISOString(),
  };
}

async function computePayrollItemsForRange(startDate: string, endDate: string) {
  const empRows = await db
    .select({ emp: employees, pos: positions })
    .from(employees)
    .innerJoin(positions, eq(employees.positionId, positions.id))
    .orderBy(employees.fullName);

  const logs = await db
    .select()
    .from(attendanceLogs)
    .where(and(gte(attendanceLogs.workDate, startDate), lte(attendanceLogs.workDate, endDate)));

  const logsByEmp = new Map<number, (typeof attendanceLogs.$inferSelect)[]>();
  for (const log of logs) {
    const arr = logsByEmp.get(log.employeeId) ?? [];
    arr.push(log);
    logsByEmp.set(log.employeeId, arr);
  }

  return empRows.map(({ emp, pos }) => {
    const empLogs = logsByEmp.get(emp.id) ?? [];
    const daysPresent = empLogs.length;
    const lateCount = empLogs.filter((l) => l.isLate).length;
    const effectiveRate = emp.dailyRateOverride ?? pos.dailyRate;
    const grossPay = empLogs.reduce((acc, l) => acc + l.dailyRateSnapshot, 0);
    const totalDeduction = empLogs.reduce((acc, l) => acc + l.lateDeductionSnapshot, 0);
    const netPay = Math.max(0, grossPay - totalDeduction);

    return {
      employeeId: emp.id,
      employeeName: emp.fullName,
      employeeCode: emp.employeeCode,
      positionTitle: pos.title,
      daysPresent,
      lateCount,
      dailyRate: effectiveRate,
      grossPay,
      totalDeduction,
      netPay,
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Health & Auth Gateway Status
  app.get('/api/auth/status', async (_req, res) => {
    try {
      const adminCountRes = await db.select({ total: count() }).from(adminAccounts);
      const schedule = await getScheduleOrDefault();
      res.json({
        hasAdmin: (adminCountRes[0]?.total ?? 0) > 0,
        companyName: schedule.companyName,
      });
    } catch (error) {
      console.error('Error checking auth status:', error);
      res.status(500).json({ error: 'Gagal terhubung ke database.' });
    }
  });

  // One-time First-Run Admin Claim
  app.post('/api/auth/admin/bootstrap', async (req, res) => {
    const { name, email, password, companyName } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Nama admin minimal 2 karakter.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Format email admin tidak valid.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    }

    try {
      const created = await db.transaction(async (tx) => {
        const existing = await tx.select({ total: count() }).from(adminAccounts);
        if ((existing[0]?.total ?? 0) > 0) {
          return null;
        }
        const inserted = await tx
          .insert(adminAccounts)
          .values({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            passwordHash: hashPassword(password),
            role: 'admin',
          })
          .returning();
        return inserted[0];
      });

      if (!created) {
        return res.status(409).json({ error: 'Akun admin utama sudah diaktifkan sebelumnya.' });
      }

      const schedule = await ensureDefaultScheduleAndPositions();
      if (typeof companyName === 'string' && companyName.trim().length >= 2) {
        await db
          .update(workScheduleSettings)
          .set({ companyName: companyName.trim(), updatedAt: new Date() })
          .where(eq(workScheduleSettings.id, schedule.id));
      }

      const token = signSessionToken({
        sub: created.id,
        role: 'admin',
        email: created.email,
        name: created.name,
      });

      res.status(201).json({
        token,
        user: {
          id: created.id,
          role: 'admin',
          name: created.name,
          email: created.email,
        },
      });
    } catch (error) {
      console.error('Admin bootstrap failed:', error);
      res.status(500).json({ error: 'Gagal membuat akun admin utama.' });
    }
  });

  // Admin Login
  app.post('/api/auth/admin/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email dan password wajib diisi dengan benar.' });
    }

    try {
      const rows = await db
        .select()
        .from(adminAccounts)
        .where(eq(adminAccounts.email, email.trim().toLowerCase()))
        .limit(1);

      const admin = rows[0];
      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        return res.status(401).json({ error: 'Email atau password admin salah.' });
      }

      const token = signSessionToken({
        sub: admin.id,
        role: 'admin',
        email: admin.email,
        name: admin.name,
      });

      res.json({
        token,
        user: {
          id: admin.id,
          role: 'admin',
          name: admin.name,
          email: admin.email,
        },
      });
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Terjadi kesalahan saat masuk ke Backoffice.' });
    }
  });

  // Employee ESS Login
  app.post('/api/auth/employee/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email dan password karyawan wajib diisi.' });
    }

    try {
      const rows = await db
        .select({ emp: employees, pos: positions })
        .from(employees)
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(eq(employees.email, email.trim().toLowerCase()))
        .limit(1);

      const record = rows[0];
      if (!record || !verifyPassword(password, record.emp.passwordHash)) {
        return res.status(401).json({ error: 'Email atau password karyawan tidak cocok.' });
      }
      if (record.emp.status !== 'active') {
        return res.status(403).json({
          error: 'Akun karyawan Anda nonaktif. Hubungi tim HR di Backoffice.',
        });
      }

      const token = signSessionToken({
        sub: record.emp.id,
        role: 'employee',
        email: record.emp.email,
        name: record.emp.fullName,
      });

      res.json({
        token,
        user: {
          id: record.emp.id,
          role: 'employee',
          name: record.emp.fullName,
          email: record.emp.email,
          employeeCode: record.emp.employeeCode,
          positionTitle: record.pos.title,
        },
      });
    } catch (error) {
      console.error('Employee login error:', error);
      res.status(500).json({ error: 'Terjadi kesalahan saat masuk ke Mobile App ESS.' });
    }
  });

  // 1-Click Demo Login (seeds realistic sample HRM data idempotently)
  app.post('/api/auth/demo-login', async (req, res) => {
    const role = req.body?.role;
    if (role !== 'admin' && role !== 'employee') {
      return res.status(400).json({ error: 'Role demo harus admin atau employee.' });
    }

    try {
      const seeded = await ensureDemoData();

      if (role === 'admin') {
        if (!seeded.admin) {
          return res.status(500).json({ error: 'Gagal menyiapkan akun demo admin.' });
        }
        const token = signSessionToken({
          sub: seeded.admin.id,
          role: 'admin',
          email: seeded.admin.email,
          name: seeded.admin.name,
        });
        return res.json({
          token,
          user: {
            id: seeded.admin.id,
            role: 'admin',
            name: seeded.admin.name,
            email: seeded.admin.email,
          },
        });
      }

      if (!seeded.employee) {
        return res.status(500).json({ error: 'Gagal menyiapkan akun demo karyawan.' });
      }
      const emp = seeded.employee.emp;
      const pos = seeded.employee.pos;
      const token = signSessionToken({
        sub: emp.id,
        role: 'employee',
        email: emp.email,
        name: emp.fullName,
      });

      return res.json({
        token,
        user: {
          id: emp.id,
          role: 'employee',
          name: emp.fullName,
          email: emp.email,
          employeeCode: emp.employeeCode,
          positionTitle: pos.title,
        },
      });
    } catch (error) {
      console.error('Demo login error:', error);
      res.status(500).json({ error: 'Gagal menjalankan demo login.' });
    }
  });

  // Verify current session
  app.get('/api/auth/me', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const payload = verifySessionToken(authHeader.slice(7).trim());
    if (!payload) {
      return res.status(401).json({ error: 'Token tidak valid' });
    }
    try {
      if (payload.role === 'admin') {
        const rows = await db
          .select()
          .from(adminAccounts)
          .where(eq(adminAccounts.id, payload.sub))
          .limit(1);
        if (!rows[0]) return res.status(401).json({ error: 'Unauthorized' });
        return res.json({
          user: {
            id: rows[0].id,
            role: 'admin',
            name: rows[0].name,
            email: rows[0].email,
          },
        });
      } else {
        const rows = await db
          .select({ emp: employees, pos: positions })
          .from(employees)
          .innerJoin(positions, eq(employees.positionId, positions.id))
          .where(eq(employees.id, payload.sub))
          .limit(1);
        if (!rows[0] || rows[0].emp.status !== 'active') {
          return res.status(401).json({ error: 'Unauthorized' });
        }
        return res.json({
          user: {
            id: rows[0].emp.id,
            role: 'employee',
            name: rows[0].emp.fullName,
            email: rows[0].emp.email,
            employeeCode: rows[0].emp.employeeCode,
            positionTitle: rows[0].pos.title,
          },
        });
      }
    } catch {
      return res.status(500).json({ error: 'Server error' });
    }
  });

  // =========================================================================
  // EMPLOYEE ESS ROUTES
  // =========================================================================

  app.get('/api/ess/dashboard', requireSession('employee'), async (req: AuthedRequest, res) => {
    try {
      const empId = req.session!.sub;
      const rows = await db
        .select({ emp: employees, pos: positions })
        .from(employees)
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(eq(employees.id, empId))
        .limit(1);

      if (!rows[0]) return res.status(404).json({ error: 'Data karyawan tidak ditemukan.' });

      const schedule = await getScheduleOrDefault();
      const todayDate = getJakartaDateString();
      const monthKey = getJakartaMonthString();
      const { startDate, endDate } = getMonthStartEnd(monthKey);

      const todayLogs = await db
        .select()
        .from(attendanceLogs)
        .where(and(eq(attendanceLogs.employeeId, empId), eq(attendanceLogs.workDate, todayDate)))
        .limit(1);

      const monthLogs = await db
        .select()
        .from(attendanceLogs)
        .where(
          and(
            eq(attendanceLogs.employeeId, empId),
            gte(attendanceLogs.workDate, startDate),
            lte(attendanceLogs.workDate, endDate),
          ),
        );

      const leaves = await db
        .select()
        .from(leaveRequests)
        .where(eq(leaveRequests.employeeId, empId))
        .orderBy(desc(leaveRequests.createdAt))
        .limit(5);

      const grossPay = monthLogs.reduce((acc, l) => acc + l.dailyRateSnapshot, 0);
      const totalDeduction = monthLogs.reduce((acc, l) => acc + l.lateDeductionSnapshot, 0);

      res.json({
        employee: serializeEmployee(rows[0].emp, rows[0].pos),
        schedule: {
          ...schedule,
          updatedAt: schedule.updatedAt.toISOString(),
        },
        todayDate,
        todayAttendance: todayLogs[0]
          ? {
              ...todayLogs[0],
              clockInAt: todayLogs[0].clockInAt.toISOString(),
              clockOutAt: todayLogs[0].clockOutAt ? todayLogs[0].clockOutAt.toISOString() : null,
            }
          : null,
        monthSummary: {
          monthKey,
          daysPresent: monthLogs.length,
          lateCount: monthLogs.filter((l) => l.isLate).length,
          grossPay,
          totalDeduction,
          netPay: Math.max(0, grossPay - totalDeduction),
        },
        recentLeaves: leaves.map((l) => ({
          ...l,
          reviewedAt: l.reviewedAt ? l.reviewedAt.toISOString() : null,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('ESS dashboard error:', error);
      res.status(500).json({ error: 'Gagal memuat beranda karyawan.' });
    }
  });

  app.post('/api/ess/attendance/clock-in', requireSession('employee'), async (req: AuthedRequest, res) => {
    const { photoDataUrl, note } = req.body ?? {};
    if (!isValidPhotoDataUrl(photoDataUrl)) {
      return res.status(400).json({ error: 'Foto selfie valid wajib disertakan untuk Clock-In.' });
    }

    try {
      const empId = req.session!.sub;
      const todayDate = getJakartaDateString();

      const existing = await db
        .select()
        .from(attendanceLogs)
        .where(and(eq(attendanceLogs.employeeId, empId), eq(attendanceLogs.workDate, todayDate)))
        .limit(1);

      if (existing[0]) {
        return res.status(409).json({ error: 'Anda sudah tercatat Clock-In hari ini.' });
      }

      const empRows = await db
        .select({ emp: employees, pos: positions })
        .from(employees)
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(eq(employees.id, empId))
        .limit(1);

      if (!empRows[0]) return res.status(404).json({ error: 'Karyawan tidak ditemukan.' });

      const schedule = await getScheduleOrDefault();
      const now = new Date();
      const currentMins = getJakartaMinutesOfDay(now);
      const startMins = parseHHMMToMinutes(schedule.workStartTime);
      const cutoffMins = startMins + schedule.lateToleranceMinutes;

      const isLate = currentMins > cutoffMins;
      const lateMinutes = isLate ? currentMins - startMins : 0;

      const dailyRateSnapshot = empRows[0].emp.dailyRateOverride ?? empRows[0].pos.dailyRate;
      const perIncidentDeduction =
        empRows[0].pos.lateDeductionPerIncident > 0
          ? empRows[0].pos.lateDeductionPerIncident
          : schedule.defaultLateDeductionAmount;
      const lateDeductionSnapshot =
        isLate && schedule.lateDeductionEnabled ? perIncidentDeduction : 0;

      const inserted = await db
        .insert(attendanceLogs)
        .values({
          employeeId: empId,
          workDate: todayDate,
          clockInAt: now,
          clockInPhoto: photoDataUrl,
          clockInNote: typeof note === 'string' ? note.trim().slice(0, 200) : '',
          isLate,
          lateMinutes,
          dailyRateSnapshot,
          lateDeductionSnapshot,
          status: isLate ? 'late' : 'present',
        })
        .returning();

      res.status(201).json({
        attendance: {
          ...inserted[0],
          clockInAt: inserted[0].clockInAt.toISOString(),
          clockOutAt: null,
        },
      });
    } catch (error) {
      console.error('Clock-in error:', error);
      res.status(500).json({ error: 'Gagal mencatat Clock-In.' });
    }
  });

  app.post('/api/ess/attendance/clock-out', requireSession('employee'), async (req: AuthedRequest, res) => {
    const { photoDataUrl, note } = req.body ?? {};
    if (!isValidPhotoDataUrl(photoDataUrl)) {
      return res.status(400).json({ error: 'Foto selfie valid wajib disertakan untuk Clock-Out.' });
    }

    try {
      const empId = req.session!.sub;
      const todayDate = getJakartaDateString();

      const existing = await db
        .select()
        .from(attendanceLogs)
        .where(and(eq(attendanceLogs.employeeId, empId), eq(attendanceLogs.workDate, todayDate)))
        .limit(1);

      if (!existing[0]) {
        return res.status(400).json({ error: 'Anda belum melakukan Clock-In hari ini.' });
      }
      if (existing[0].clockOutAt) {
        return res.status(409).json({ error: 'Anda sudah melakukan Clock-Out hari ini.' });
      }

      const updated = await db
        .update(attendanceLogs)
        .set({
          clockOutAt: new Date(),
          clockOutPhoto: photoDataUrl,
          clockOutNote: typeof note === 'string' ? note.trim().slice(0, 200) : '',
        })
        .where(eq(attendanceLogs.id, existing[0].id))
        .returning();

      res.json({
        attendance: {
          ...updated[0],
          clockInAt: updated[0].clockInAt.toISOString(),
          clockOutAt: updated[0].clockOutAt ? updated[0].clockOutAt.toISOString() : null,
        },
      });
    } catch (error) {
      console.error('Clock-out error:', error);
      res.status(500).json({ error: 'Gagal mencatat Clock-Out.' });
    }
  });

  app.get('/api/ess/attendance/history', requireSession('employee'), async (req: AuthedRequest, res) => {
    try {
      const empId = req.session!.sub;
      const monthParam =
        typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
          ? req.query.month
          : getJakartaMonthString();

      const { startDate, endDate } = getMonthStartEnd(monthParam);
      const logs = await db
        .select()
        .from(attendanceLogs)
        .where(
          and(
            eq(attendanceLogs.employeeId, empId),
            gte(attendanceLogs.workDate, startDate),
            lte(attendanceLogs.workDate, endDate),
          ),
        )
        .orderBy(desc(attendanceLogs.workDate));

      const grossPay = logs.reduce((acc, l) => acc + l.dailyRateSnapshot, 0);
      const totalDeduction = logs.reduce((acc, l) => acc + l.lateDeductionSnapshot, 0);

      res.json({
        month: monthParam,
        summary: {
          daysPresent: logs.length,
          lateCount: logs.filter((l) => l.isLate).length,
          grossPay,
          totalDeduction,
          netPay: Math.max(0, grossPay - totalDeduction),
        },
        logs: logs.map((l) => ({
          ...l,
          clockInAt: l.clockInAt.toISOString(),
          clockOutAt: l.clockOutAt ? l.clockOutAt.toISOString() : null,
        })),
      });
    } catch (error) {
      console.error('ESS attendance history error:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat presensi.' });
    }
  });

  app.get('/api/ess/leaves', requireSession('employee'), async (req: AuthedRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(leaveRequests)
        .where(eq(leaveRequests.employeeId, req.session!.sub))
        .orderBy(desc(leaveRequests.createdAt));

      res.json({
        leaves: rows.map((l) => ({
          ...l,
          reviewedAt: l.reviewedAt ? l.reviewedAt.toISOString() : null,
          createdAt: l.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      console.error('ESS leaves fetch error:', error);
      res.status(500).json({ error: 'Gagal memuat data cuti.' });
    }
  });

  app.post('/api/ess/leaves', requireSession('employee'), async (req: AuthedRequest, res) => {
    const { leaveType, startDate, endDate, reason } = req.body ?? {};
    if (!['cuti_tahunan', 'sakit', 'izin'].includes(leaveType)) {
      return res.status(400).json({ error: 'Jenis cuti tidak valid.' });
    }
    if (!isValidYmdDate(startDate) || !isValidYmdDate(endDate)) {
      return res.status(400).json({ error: 'Tanggal mulai dan selesai tidak valid.' });
    }
    const totalDays = calculateDaysInclusive(startDate, endDate);
    if (totalDays <= 0 || totalDays > 60) {
      return res.status(400).json({ error: 'Rentang tanggal cuti tidak valid.' });
    }
    if (typeof reason !== 'string' || reason.trim().length < 4) {
      return res.status(400).json({ error: 'Alasan pengajuan minimal 4 karakter.' });
    }

    try {
      const inserted = await db
        .insert(leaveRequests)
        .values({
          employeeId: req.session!.sub,
          leaveType,
          startDate,
          endDate,
          totalDays,
          reason: reason.trim().slice(0, 400),
          status: 'pending',
        })
        .returning();

      res.status(201).json({
        leave: {
          ...inserted[0],
          reviewedAt: null,
          createdAt: inserted[0].createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Create leave error:', error);
      res.status(500).json({ error: 'Gagal mengajukan cuti.' });
    }
  });

  app.post('/api/ess/change-password', requireSession('employee'), async (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    try {
      const rows = await db
        .select()
        .from(employees)
        .where(eq(employees.id, req.session!.sub))
        .limit(1);
      if (!rows[0] || !verifyPassword(currentPassword, rows[0].passwordHash)) {
        return res.status(400).json({ error: 'Password lama tidak sesuai.' });
      }

      await db
        .update(employees)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(employees.id, req.session!.sub));

      res.json({ success: true });
    } catch (error) {
      console.error('Change employee password error:', error);
      res.status(500).json({ error: 'Gagal mengubah password.' });
    }
  });

  app.get('/api/ess/payslips', requireSession('employee'), async (req: AuthedRequest, res) => {
    try {
      const rows = await db
        .select({ item: payrollItems, run: payrollRuns })
        .from(payrollItems)
        .innerJoin(payrollRuns, eq(payrollItems.payrollRunId, payrollRuns.id))
        .where(
          and(
            eq(payrollItems.employeeId, req.session!.sub),
            eq(payrollRuns.status, 'finalized'),
          ),
        )
        .orderBy(desc(payrollRuns.endDate));

      res.json({
        payslips: rows.map(({ item, run }) => ({
          id: item.id,
          periodLabel: run.periodLabel,
          startDate: run.startDate,
          endDate: run.endDate,
          daysPresent: item.daysPresent,
          lateCount: item.lateCount,
          dailyRate: item.dailyRate,
          grossPay: item.grossPay,
          totalDeduction: item.totalDeduction,
          netPay: item.netPay,
          finalizedAt: run.finalizedAt ? run.finalizedAt.toISOString() : null,
        })),
      });
    } catch (error) {
      console.error('ESS payslips error:', error);
      res.status(500).json({ error: 'Gagal memuat slip gaji.' });
    }
  });

  // =========================================================================
  // BACKOFFICE ADMIN ROUTES
  // =========================================================================

  app.get('/api/admin/overview', requireSession('admin'), async (req, res) => {
    try {
      const targetDate =
        typeof req.query.date === 'string' && isValidYmdDate(req.query.date)
          ? req.query.date
          : getJakartaDateString();

      const activeEmpRes = await db
        .select({ total: count() })
        .from(employees)
        .where(eq(employees.status, 'active'));

      const pendingLeavesRes = await db
        .select({ total: count() })
        .from(leaveRequests)
        .where(eq(leaveRequests.status, 'pending'));

      const todayLogsRows = await db
        .select({ log: attendanceLogs, emp: employees, pos: positions })
        .from(attendanceLogs)
        .innerJoin(employees, eq(attendanceLogs.employeeId, employees.id))
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(eq(attendanceLogs.workDate, targetDate))
        .orderBy(desc(attendanceLogs.clockInAt));

      const monthKey = targetDate.slice(0, 7);
      const { startDate, endDate } = getMonthStartEnd(monthKey);
      const monthLogs = await db
        .select()
        .from(attendanceLogs)
        .where(and(gte(attendanceLogs.workDate, startDate), lte(attendanceLogs.workDate, endDate)));

      const estimatedMonthPayroll = monthLogs.reduce(
        (sum, l) => sum + Math.max(0, l.dailyRateSnapshot - l.lateDeductionSnapshot),
        0,
      );

      const pendingLeavesRows = await db
        .select({ leave: leaveRequests, emp: employees, pos: positions })
        .from(leaveRequests)
        .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(eq(leaveRequests.status, 'pending'))
        .orderBy(desc(leaveRequests.createdAt))
        .limit(6);

      const schedule = await getScheduleOrDefault();

      res.json({
        targetDate,
        companyName: schedule.companyName,
        stats: {
          activeEmployees: activeEmpRes[0]?.total ?? 0,
          presentOnDate: todayLogsRows.length,
          lateOnDate: todayLogsRows.filter((r) => r.log.isLate).length,
          pendingLeaves: pendingLeavesRes[0]?.total ?? 0,
          estimatedMonthPayroll,
        },
        recentAttendance: todayLogsRows.map(({ log, emp, pos }) => ({
          ...log,
          clockInAt: log.clockInAt.toISOString(),
          clockOutAt: log.clockOutAt ? log.clockOutAt.toISOString() : null,
          employeeName: emp.fullName,
          employeeCode: emp.employeeCode,
          positionTitle: pos.title,
        })),
        pendingLeaveItems: pendingLeavesRows.map(({ leave, emp, pos }) => ({
          ...leave,
          reviewedAt: leave.reviewedAt ? leave.reviewedAt.toISOString() : null,
          createdAt: leave.createdAt.toISOString(),
          employeeName: emp.fullName,
          employeeCode: emp.employeeCode,
          positionTitle: pos.title,
        })),
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Gagal memuat ringkasan Backoffice.' });
    }
  });

  // Positions CRUD
  app.get('/api/admin/positions', requireSession('admin'), async (_req, res) => {
    try {
      const rows = await db.select().from(positions).orderBy(positions.title);
      res.json({
        positions: rows.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
      });
    } catch (error) {
      console.error('List positions error:', error);
      res.status(500).json({ error: 'Gagal memuat data jabatan.' });
    }
  });

  app.post('/api/admin/positions', requireSession('admin'), async (req, res) => {
    const { title, department, dailyRate, lateDeductionPerIncident } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2) {
      return res.status(400).json({ error: 'Nama jabatan minimal 2 karakter.' });
    }
    if (typeof department !== 'string' || department.trim().length < 2) {
      return res.status(400).json({ error: 'Departemen wajib diisi.' });
    }
    const rate = Number(dailyRate);
    const deduction = Number(lateDeductionPerIncident ?? 0);
    if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(deduction) || deduction < 0) {
      return res.status(400).json({ error: 'Tarif harian dan potongan harus berupa angka valid.' });
    }

    try {
      const inserted = await db
        .insert(positions)
        .values({
          title: title.trim(),
          department: department.trim(),
          dailyRate: Math.round(rate),
          lateDeductionPerIncident: Math.round(deduction),
        })
        .returning();
      res.status(201).json({
        position: { ...inserted[0], createdAt: inserted[0].createdAt.toISOString() },
      });
    } catch (error) {
      console.error('Create position error:', error);
      res.status(500).json({ error: 'Gagal menambahkan jabatan.' });
    }
  });

  app.put('/api/admin/positions/:id', requireSession('admin'), async (req, res) => {
    const id = Number(req.params.id);
    const { title, department, dailyRate, lateDeductionPerIncident } = req.body ?? {};
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID jabatan tidak valid.' });
    }
    if (typeof title !== 'string' || title.trim().length < 2 || typeof department !== 'string') {
      return res.status(400).json({ error: 'Data jabatan tidak lengkap.' });
    }
    const rate = Number(dailyRate);
    const deduction = Number(lateDeductionPerIncident ?? 0);
    if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(deduction) || deduction < 0) {
      return res.status(400).json({ error: 'Nominal gaji/potongan tidak valid.' });
    }

    try {
      const updated = await db
        .update(positions)
        .set({
          title: title.trim(),
          department: department.trim(),
          dailyRate: Math.round(rate),
          lateDeductionPerIncident: Math.round(deduction),
        })
        .where(eq(positions.id, id))
        .returning();

      if (!updated[0]) return res.status(404).json({ error: 'Jabatan tidak ditemukan.' });
      res.json({ position: { ...updated[0], createdAt: updated[0].createdAt.toISOString() } });
    } catch (error) {
      console.error('Update position error:', error);
      res.status(500).json({ error: 'Gagal memperbarui jabatan.' });
    }
  });

  app.delete('/api/admin/positions/:id', requireSession('admin'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    try {
      const used = await db
        .select({ total: count() })
        .from(employees)
        .where(eq(employees.positionId, id));
      if ((used[0]?.total ?? 0) > 0) {
        return res.status(409).json({
          error: 'Jabatan masih digunakan oleh karyawan aktif/terdaftar. Pindahkan karyawan terlebih dahulu.',
        });
      }
      await db.delete(positions).where(eq(positions.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error('Delete position error:', error);
      res.status(500).json({ error: 'Gagal menghapus jabatan.' });
    }
  });

  // Employees & ESS Login Credential Management
  app.get('/api/admin/employees', requireSession('admin'), async (_req, res) => {
    try {
      const rows = await db
        .select({ emp: employees, pos: positions })
        .from(employees)
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .orderBy(desc(employees.id));

      res.json({
        employees: rows.map(({ emp, pos }) => serializeEmployee(emp, pos)),
      });
    } catch (error) {
      console.error('List employees error:', error);
      res.status(500).json({ error: 'Gagal memuat data karyawan.' });
    }
  });

  app.post('/api/admin/employees', requireSession('admin'), async (req, res) => {
    const {
      employeeCode,
      fullName,
      email,
      password,
      positionId,
      dailyRateOverride,
      phone,
      address,
      joinDate,
      status,
      bankName,
      bankAccount,
    } = req.body ?? {};

    if (typeof employeeCode !== 'string' || employeeCode.trim().length < 2) {
      return res.status(400).json({ error: 'NIP / Kode karyawan wajib diisi.' });
    }
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Nama lengkap karyawan wajib diisi.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Format email login ESS tidak valid.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password login ESS minimal 6 karakter.' });
    }
    const posId = Number(positionId);
    if (!Number.isInteger(posId) || posId <= 0) {
      return res.status(400).json({ error: 'Jabatan wajib dipilih.' });
    }
    const safeJoinDate = isValidYmdDate(joinDate) ? joinDate : getJakartaDateString();
    const overrideVal =
      dailyRateOverride !== null && dailyRateOverride !== undefined && dailyRateOverride !== ''
        ? Math.max(0, Math.round(Number(dailyRateOverride)))
        : null;

    try {
      const posRows = await db.select().from(positions).where(eq(positions.id, posId)).limit(1);
      if (!posRows[0]) return res.status(400).json({ error: 'Jabatan tidak ditemukan.' });

      const inserted = await db
        .insert(employees)
        .values({
          employeeCode: employeeCode.trim().toUpperCase(),
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          passwordHash: hashPassword(password),
          positionId: posId,
          dailyRateOverride: overrideVal,
          phone: typeof phone === 'string' ? phone.trim() : '',
          address: typeof address === 'string' ? address.trim() : '',
          joinDate: safeJoinDate,
          status: status === 'inactive' ? 'inactive' : 'active',
          bankName: typeof bankName === 'string' ? bankName.trim() : '',
          bankAccount: typeof bankAccount === 'string' ? bankAccount.trim() : '',
        })
        .returning();

      res.status(201).json({
        employee: serializeEmployee(inserted[0], posRows[0]),
      });
    } catch (error: unknown) {
      console.error('Create employee error:', error);
      const message = error instanceof Error ? error.message : '';
      if (message.includes('unique')) {
        return res.status(409).json({ error: 'Email atau NIP karyawan sudah terdaftar.' });
      }
      res.status(500).json({ error: 'Gagal menambahkan karyawan baru.' });
    }
  });

  app.put('/api/admin/employees/:id', requireSession('admin'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });

    const {
      employeeCode,
      fullName,
      email,
      password,
      positionId,
      dailyRateOverride,
      phone,
      address,
      joinDate,
      status,
      bankName,
      bankAccount,
    } = req.body ?? {};

    if (typeof fullName !== 'string' || fullName.trim().length < 2 || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Nama dan email karyawan wajib valid.' });
    }
    const posId = Number(positionId);
    if (!Number.isInteger(posId) || posId <= 0) {
      return res.status(400).json({ error: 'Jabatan wajib dipilih.' });
    }
    if (typeof password === 'string' && password.length > 0 && password.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    try {
      const posRows = await db.select().from(positions).where(eq(positions.id, posId)).limit(1);
      if (!posRows[0]) return res.status(400).json({ error: 'Jabatan tidak ditemukan.' });

      const overrideVal =
        dailyRateOverride !== null && dailyRateOverride !== undefined && dailyRateOverride !== ''
          ? Math.max(0, Math.round(Number(dailyRateOverride)))
          : null;

      const updateValues: Partial<typeof employees.$inferInsert> = {
        employeeCode:
          typeof employeeCode === 'string' && employeeCode.trim()
            ? employeeCode.trim().toUpperCase()
            : undefined,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        positionId: posId,
        dailyRateOverride: overrideVal,
        phone: typeof phone === 'string' ? phone.trim() : '',
        address: typeof address === 'string' ? address.trim() : '',
        joinDate: isValidYmdDate(joinDate) ? joinDate : undefined,
        status: status === 'inactive' ? 'inactive' : 'active',
        bankName: typeof bankName === 'string' ? bankName.trim() : '',
        bankAccount: typeof bankAccount === 'string' ? bankAccount.trim() : '',
      };

      if (typeof password === 'string' && password.length >= 6) {
        updateValues.passwordHash = hashPassword(password);
      }

      const updated = await db
        .update(employees)
        .set(updateValues)
        .where(eq(employees.id, id))
        .returning();

      if (!updated[0]) return res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
      res.json({ employee: serializeEmployee(updated[0], posRows[0]) });
    } catch (error: unknown) {
      console.error('Update employee error:', error);
      const message = error instanceof Error ? error.message : '';
      if (message.includes('unique')) {
        return res.status(409).json({ error: 'Email atau NIP sudah dipakai karyawan lain.' });
      }
      res.status(500).json({ error: 'Gagal memperbarui data karyawan.' });
    }
  });

  app.post('/api/admin/employees/:id/reset-password', requireSession('admin'), async (req, res) => {
    const id = Number(req.params.id);
    const { newPassword } = req.body ?? {};
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    try {
      const updated = await db
        .update(employees)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(employees.id, id))
        .returning({ id: employees.id });
      if (!updated[0]) return res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
      res.json({ success: true });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'Gagal mereset password karyawan.' });
    }
  });

  // Work Schedule Settings
  app.get('/api/admin/schedule', requireSession('admin'), async (_req, res) => {
    try {
      const schedule = await getScheduleOrDefault();
      res.json({
        schedule: {
          ...schedule,
          updatedAt: schedule.updatedAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Get schedule error:', error);
      res.status(500).json({ error: 'Gagal memuat jadwal kerja.' });
    }
  });

  app.put('/api/admin/schedule', requireSession('admin'), async (req, res) => {
    const {
      companyName,
      workStartTime,
      workEndTime,
      lateToleranceMinutes,
      lateDeductionEnabled,
      defaultLateDeductionAmount,
      workDays,
    } = req.body ?? {};

    if (!/^\d{2}:\d{2}$/.test(workStartTime) || !/^\d{2}:\d{2}$/.test(workEndTime)) {
      return res.status(400).json({ error: 'Format jam kerja harus HH:MM.' });
    }

    try {
      const existing = await getScheduleOrDefault();
      const safeDays: WorkDaysMap = {
        mon: Boolean(workDays?.mon),
        tue: Boolean(workDays?.tue),
        wed: Boolean(workDays?.wed),
        thu: Boolean(workDays?.thu),
        fri: Boolean(workDays?.fri),
        sat: Boolean(workDays?.sat),
        sun: Boolean(workDays?.sun),
      };

      const updated = await db
        .update(workScheduleSettings)
        .set({
          companyName:
            typeof companyName === 'string' && companyName.trim().length >= 2
              ? companyName.trim()
              : existing.companyName,
          workStartTime,
          workEndTime,
          lateToleranceMinutes: Math.max(0, Math.min(180, Math.round(Number(lateToleranceMinutes ?? 15)))),
          lateDeductionEnabled: Boolean(lateDeductionEnabled),
          defaultLateDeductionAmount: Math.max(0, Math.round(Number(defaultLateDeductionAmount ?? 0))),
          workDays: safeDays,
          updatedAt: new Date(),
        })
        .where(eq(workScheduleSettings.id, existing.id))
        .returning();

      res.json({
        schedule: {
          ...updated[0],
          updatedAt: updated[0].updatedAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Update schedule error:', error);
      res.status(500).json({ error: 'Gagal menyimpan jadwal kerja.' });
    }
  });

  // Attendance Logs
  app.get('/api/admin/attendance', requireSession('admin'), async (req, res) => {
    try {
      const monthDefault = getJakartaMonthString();
      const { startDate: defStart, endDate: defEnd } = getMonthStartEnd(monthDefault);
      const startDate =
        typeof req.query.startDate === 'string' && isValidYmdDate(req.query.startDate)
          ? req.query.startDate
          : defStart;
      const endDate =
        typeof req.query.endDate === 'string' && isValidYmdDate(req.query.endDate)
          ? req.query.endDate
          : defEnd;
      const employeeIdFilter = Number(req.query.employeeId);
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';

      const conditions = [
        gte(attendanceLogs.workDate, startDate),
        lte(attendanceLogs.workDate, endDate),
      ];
      if (Number.isInteger(employeeIdFilter) && employeeIdFilter > 0) {
        conditions.push(eq(attendanceLogs.employeeId, employeeIdFilter));
      }
      if (statusFilter === 'present' || statusFilter === 'late') {
        conditions.push(eq(attendanceLogs.status, statusFilter));
      }

      const rows = await db
        .select({ log: attendanceLogs, emp: employees, pos: positions })
        .from(attendanceLogs)
        .innerJoin(employees, eq(attendanceLogs.employeeId, employees.id))
        .innerJoin(positions, eq(employees.positionId, positions.id))
        .where(and(...conditions))
        .orderBy(desc(attendanceLogs.workDate), desc(attendanceLogs.clockInAt));

      res.json({
        startDate,
        endDate,
        logs: rows.map(({ log, emp, pos }) => ({
          ...log,
          clockInAt: log.clockInAt.toISOString(),
          clockOutAt: log.clockOutAt ? log.clockOutAt.toISOString() : null,
          employeeName: emp.fullName,
          employeeCode: emp.employeeCode,
          positionTitle: pos.title,
        })),
      });
    } catch (error) {
      console.error('Admin attendance error:', error);
      res.status(500).json({ error: 'Gagal memuat log kehadiran.' });
    }
  });

  // Leaves Approval
  app.get('/api/admin/leaves', requireSession('admin'), async (req, res) => {
    try {
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
      const baseQuery = db
        .select({ leave: leaveRequests, emp: employees, pos: positions })
        .from(leaveRequests)
        .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
        .innerJoin(positions, eq(employees.positionId, positions.id));

      const rows =
        statusFilter === 'pending' || statusFilter === 'approved' || statusFilter === 'rejected'
          ? await baseQuery
              .where(eq(leaveRequests.status, statusFilter))
              .orderBy(desc(leaveRequests.createdAt))
          : await baseQuery.orderBy(desc(leaveRequests.createdAt));

      res.json({
        leaves: rows.map(({ leave, emp, pos }) => ({
          ...leave,
          reviewedAt: leave.reviewedAt ? leave.reviewedAt.toISOString() : null,
          createdAt: leave.createdAt.toISOString(),
          employeeName: emp.fullName,
          employeeCode: emp.employeeCode,
          positionTitle: pos.title,
        })),
      });
    } catch (error) {
      console.error('Admin leaves error:', error);
      res.status(500).json({ error: 'Gagal memuat pengajuan cuti.' });
    }
  });

  app.patch('/api/admin/leaves/:id/decision', requireSession('admin'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { status, adminNote } = req.body ?? {};
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });
    if (status !== 'approved' && status !== 'rejected') {
      return res.status(400).json({ error: 'Keputusan harus approved atau rejected.' });
    }

    try {
      const updated = await db
        .update(leaveRequests)
        .set({
          status,
          adminNote: typeof adminNote === 'string' ? adminNote.trim().slice(0, 300) : '',
          reviewedBy: req.session!.name,
          reviewedAt: new Date(),
        })
        .where(eq(leaveRequests.id, id))
        .returning();

      if (!updated[0]) return res.status(404).json({ error: 'Pengajuan cuti tidak ditemukan.' });
      res.json({
        leave: {
          ...updated[0],
          reviewedAt: updated[0].reviewedAt ? updated[0].reviewedAt.toISOString() : null,
          createdAt: updated[0].createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Leave decision error:', error);
      res.status(500).json({ error: 'Gagal memproses persetujuan cuti.' });
    }
  });

  // Payroll (Daily Wage Model)
  app.get('/api/admin/payroll/preview', requireSession('admin'), async (req, res) => {
    try {
      const { startDate: defStart, endDate: defEnd } = getMonthStartEnd(getJakartaMonthString());
      const startDate =
        typeof req.query.startDate === 'string' && isValidYmdDate(req.query.startDate)
          ? req.query.startDate
          : defStart;
      const endDate =
        typeof req.query.endDate === 'string' && isValidYmdDate(req.query.endDate)
          ? req.query.endDate
          : defEnd;

      const items = await computePayrollItemsForRange(startDate, endDate);
      const totalAmount = items.reduce((sum, i) => sum + i.netPay, 0);
      res.json({ startDate, endDate, totalAmount, items });
    } catch (error) {
      console.error('Payroll preview error:', error);
      res.status(500).json({ error: 'Gagal menghitung pratinjau payroll.' });
    }
  });

  app.get('/api/admin/payroll/runs', requireSession('admin'), async (_req, res) => {
    try {
      const runs = await db.select().from(payrollRuns).orderBy(desc(payrollRuns.createdAt));
      const allItems = await db.select().from(payrollItems);

      const itemsByRun = new Map<number, (typeof payrollItems.$inferSelect)[]>();
      for (const item of allItems) {
        const arr = itemsByRun.get(item.payrollRunId) ?? [];
        arr.push(item);
        itemsByRun.set(item.payrollRunId, arr);
      }

      res.json({
        runs: runs.map((r) => ({
          ...r,
          finalizedAt: r.finalizedAt ? r.finalizedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
          items: itemsByRun.get(r.id) ?? [],
        })),
      });
    } catch (error) {
      console.error('List payroll runs error:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat payroll.' });
    }
  });

  app.post('/api/admin/payroll/runs', requireSession('admin'), async (req, res) => {
    const { periodLabel, startDate, endDate, finalize } = req.body ?? {};
    if (typeof periodLabel !== 'string' || periodLabel.trim().length < 3) {
      return res.status(400).json({ error: 'Nama periode payroll wajib diisi.' });
    }
    if (!isValidYmdDate(startDate) || !isValidYmdDate(endDate) || startDate > endDate) {
      return res.status(400).json({ error: 'Rentang tanggal payroll tidak valid.' });
    }

    try {
      const computedItems = await computePayrollItemsForRange(startDate, endDate);
      const totalAmount = computedItems.reduce((sum, i) => sum + i.netPay, 0);
      const isFinal = Boolean(finalize);

      const createdRun = await db.transaction(async (tx) => {
        const runInserted = await tx
          .insert(payrollRuns)
          .values({
            periodLabel: periodLabel.trim(),
            startDate,
            endDate,
            status: isFinal ? 'finalized' : 'draft',
            totalAmount,
            finalizedAt: isFinal ? new Date() : null,
          })
          .returning();

        const run = runInserted[0];
        if (computedItems.length > 0) {
          await tx.insert(payrollItems).values(
            computedItems.map((item) => ({
              payrollRunId: run.id,
              employeeId: item.employeeId,
              employeeName: item.employeeName,
              employeeCode: item.employeeCode,
              positionTitle: item.positionTitle,
              daysPresent: item.daysPresent,
              lateCount: item.lateCount,
              dailyRate: item.dailyRate,
              grossPay: item.grossPay,
              totalDeduction: item.totalDeduction,
              netPay: item.netPay,
            })),
          );
        }
        return run;
      });

      res.status(201).json({
        run: {
          ...createdRun,
          finalizedAt: createdRun.finalizedAt ? createdRun.finalizedAt.toISOString() : null,
          createdAt: createdRun.createdAt.toISOString(),
          items: computedItems,
        },
      });
    } catch (error) {
      console.error('Create payroll run error:', error);
      res.status(500).json({ error: 'Gagal menyimpan perhitungan payroll.' });
    }
  });

  app.patch('/api/admin/payroll/runs/:id/finalize', requireSession('admin'), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid.' });

    try {
      const updated = await db
        .update(payrollRuns)
        .set({ status: 'finalized', finalizedAt: new Date() })
        .where(eq(payrollRuns.id, id))
        .returning();

      if (!updated[0]) return res.status(404).json({ error: 'Periode payroll tidak ditemukan.' });
      res.json({
        run: {
          ...updated[0],
          finalizedAt: updated[0].finalizedAt ? updated[0].finalizedAt.toISOString() : null,
          createdAt: updated[0].createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('Finalize payroll run error:', error);
      res.status(500).json({ error: 'Gagal memfinalisasi payroll.' });
    }
  });

  // Frontend Serving (Vite middleware in dev, static dist in production)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NusaHR server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
