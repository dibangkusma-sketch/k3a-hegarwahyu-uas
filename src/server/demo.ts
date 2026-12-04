import zlib from 'zlib';
import { and, count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminAccounts,
  attendanceLogs,
  employees,
  leaveRequests,
  positions,
  workScheduleSettings,
} from '../db/schema.ts';
import { getJakartaDateString } from '../lib/date.ts';
import { hashPassword } from './security.ts';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function generateSampleSelfiePng(bgRgb: [number, number, number], accentRgb: [number, number, number]): string {
  const size = 96;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const headDist = Math.hypot(x - cx, y - size * 0.36);
      const bodyDist = Math.hypot((x - cx) * 0.72, y - size * 0.88);
      const isPerson = headDist <= size * 0.17 || bodyDist <= size * 0.28;

      const rgb = isPerson ? accentRgb : bgRgb;
      raw[idx] = rgb[0];
      raw[idx + 1] = rgb[1];
      raw[idx + 2] = rgb[2];
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);

  return `data:image/png;base64,${png.toString('base64')}`;
}

function offsetJakartaYmd(daysDelta: number): string {
  const today = getJakartaDateString();
  const base = new Date(`${today}T12:00:00+07:00`);
  base.setDate(base.getDate() + daysDelta);
  return getJakartaDateString(base);
}

export async function ensureDemoData() {
  // 1. Ensure default schedule
  const existingSchedules = await db.select().from(workScheduleSettings).limit(1);
  if (!existingSchedules[0]) {
    await db.insert(workScheduleSettings).values({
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
    });
  }

  // 2. Ensure positions
  let posList = await db.select().from(positions);
  if (posList.length === 0) {
    posList = await db
      .insert(positions)
      .values([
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
      ])
      .returning();
  }

  // 3. Ensure Demo Admin
  await db
    .insert(adminAccounts)
    .values({
      name: 'Hendra Pratama (Demo HR)',
      email: 'admin.demo@nusahr.id',
      passwordHash: hashPassword('DemoAdmin123'),
      role: 'admin',
    })
    .onConflictDoNothing({ target: adminAccounts.email });

  const adminRows = await db
    .select()
    .from(adminAccounts)
    .where(eq(adminAccounts.email, 'admin.demo@nusahr.id'))
    .limit(1);

  // 4. Ensure 3 Demo Employees
  const posStaff = posList[0];
  const posSpv = posList[1] ?? posList[0];
  const posFinance = posList[2] ?? posList[0];

  const empPasswordHash = hashPassword('DemoKaryawan123');
  const demoEmployeesSeed = [
    {
      employeeCode: 'EMP-001',
      fullName: 'Rina Wijaya',
      email: 'rina.wijaya@nusahr.id',
      passwordHash: empPasswordHash,
      positionId: posStaff.id,
      phone: '0812-3456-7890',
      address: 'Jl. Jenderal Sudirman Kav. 21, Jakarta Selatan',
      joinDate: offsetJakartaYmd(-180),
      status: 'active',
      bankName: 'BCA',
      bankAccount: '8820194421',
    },
    {
      employeeCode: 'EMP-002',
      fullName: 'Budi Santoso',
      email: 'budi.santoso@nusahr.id',
      passwordHash: empPasswordHash,
      positionId: posSpv.id,
      phone: '0813-9988-1122',
      address: 'Jl. Kemang Raya No. 14, Jakarta Selatan',
      joinDate: offsetJakartaYmd(-320),
      status: 'active',
      bankName: 'Mandiri',
      bankAccount: '124000918273',
    },
    {
      employeeCode: 'EMP-003',
      fullName: 'Siti Rahma',
      email: 'siti.rahma@nusahr.id',
      passwordHash: empPasswordHash,
      positionId: posFinance.id,
      phone: '0811-7766-5544',
      address: 'Jl. Menteng Dalam No. 8, Jakarta Pusat',
      joinDate: offsetJakartaYmd(-240),
      status: 'active',
      bankName: 'BNI',
      bankAccount: '0392817465',
    },
  ];

  for (const seed of demoEmployeesSeed) {
    await db
      .insert(employees)
      .values(seed)
      .onConflictDoNothing({ target: employees.email });
  }

  const rinaRows = await db
    .select({ emp: employees, pos: positions })
    .from(employees)
    .innerJoin(positions, eq(employees.positionId, positions.id))
    .where(eq(employees.email, 'rina.wijaya@nusahr.id'))
    .limit(1);

  const budiRows = await db
    .select({ emp: employees, pos: positions })
    .from(employees)
    .innerJoin(positions, eq(employees.positionId, positions.id))
    .where(eq(employees.email, 'budi.santoso@nusahr.id'))
    .limit(1);

  const sitiRows = await db
    .select({ emp: employees, pos: positions })
    .from(employees)
    .innerJoin(positions, eq(employees.positionId, positions.id))
    .where(eq(employees.email, 'siti.rahma@nusahr.id'))
    .limit(1);

  const rina = rinaRows[0];
  const budi = budiRows[0];
  const siti = sitiRows[0];

  // 5. Seed sample attendance logs if Rina has none yet
  if (rina && budi && siti) {
    const rinaLogCount = await db
      .select({ total: count() })
      .from(attendanceLogs)
      .where(eq(attendanceLogs.employeeId, rina.emp.id));

    if ((rinaLogCount[0]?.total ?? 0) === 0) {
      const photoInA = generateSampleSelfiePng([226, 245, 236], [5, 150, 105]);
      const photoOutA = generateSampleSelfiePng([226, 232, 240], [15, 23, 42]);
      const photoInB = generateSampleSelfiePng([236, 253, 245], [4, 120, 87]);
      const photoInC = generateSampleSelfiePng([254, 243, 199], [217, 119, 6]);

      const pastOffsets = [-4, -3, -2, -1];
      for (const offset of pastOffsets) {
        const workDate = offsetJakartaYmd(offset);
        const isLateDay = offset === -2;

        // Rina past logs (today stays open so user can test live Selfie Clock-In!)
        await db
          .insert(attendanceLogs)
          .values({
            employeeId: rina.emp.id,
            workDate,
            clockInAt: new Date(`${workDate}T${isLateDay ? '08:28:00' : '07:54:00'}+07:00`),
            clockInPhoto: photoInA,
            clockInNote: 'WFO Kantor Pusat',
            clockOutAt: new Date(`${workDate}T17:08:00+07:00`),
            clockOutPhoto: photoOutA,
            clockOutNote: 'Selesai shift harian',
            isLate: isLateDay,
            lateMinutes: isLateDay ? 28 : 0,
            dailyRateSnapshot: rina.emp.dailyRateOverride ?? rina.pos.dailyRate,
            lateDeductionSnapshot: isLateDay ? rina.pos.lateDeductionPerIncident : 0,
            status: isLateDay ? 'late' : 'present',
          })
          .onConflictDoNothing();

        // Budi past logs
        await db
          .insert(attendanceLogs)
          .values({
            employeeId: budi.emp.id,
            workDate,
            clockInAt: new Date(`${workDate}T07:50:00+07:00`),
            clockInPhoto: photoInB,
            clockInNote: 'Site Operasional Selatan',
            clockOutAt: new Date(`${workDate}T17:15:00+07:00`),
            clockOutPhoto: photoOutA,
            clockOutNote: 'Laporan harian terkirim',
            isLate: false,
            lateMinutes: 0,
            dailyRateSnapshot: budi.emp.dailyRateOverride ?? budi.pos.dailyRate,
            lateDeductionSnapshot: 0,
            status: 'present',
          })
          .onConflictDoNothing();
      }

      // Today's logs for Budi (on time) & Siti (late) so Backoffice Overview is populated today
      const today = getJakartaDateString();
      await db
        .insert(attendanceLogs)
        .values({
          employeeId: budi.emp.id,
          workDate: today,
          clockInAt: new Date(`${today}T07:52:00+07:00`),
          clockInPhoto: photoInB,
          clockInNote: 'Check-in Lapangan',
          isLate: false,
          lateMinutes: 0,
          dailyRateSnapshot: budi.emp.dailyRateOverride ?? budi.pos.dailyRate,
          lateDeductionSnapshot: 0,
          status: 'present',
        })
        .onConflictDoNothing();

      await db
        .insert(attendanceLogs)
        .values({
          employeeId: siti.emp.id,
          workDate: today,
          clockInAt: new Date(`${today}T08:22:00+07:00`),
          clockInPhoto: photoInC,
          clockInNote: 'Kendala lalu lintas pagi',
          isLate: true,
          lateMinutes: 22,
          dailyRateSnapshot: siti.emp.dailyRateOverride ?? siti.pos.dailyRate,
          lateDeductionSnapshot: siti.pos.lateDeductionPerIncident,
          status: 'late',
        })
        .onConflictDoNothing();
    }

    // 6. Seed sample leave requests if none exist for demo employees
    const budiLeaveCount = await db
      .select({ total: count() })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, budi.emp.id)));

    if ((budiLeaveCount[0]?.total ?? 0) === 0) {
      await db.insert(leaveRequests).values([
        {
          employeeId: budi.emp.id,
          leaveType: 'cuti_tahunan',
          startDate: offsetJakartaYmd(5),
          endDate: offsetJakartaYmd(6),
          totalDays: 2,
          reason: 'Keperluan acara keluarga di luar kota',
          status: 'pending',
        },
        {
          employeeId: rina.emp.id,
          leaveType: 'izin',
          startDate: offsetJakartaYmd(-10),
          endDate: offsetJakartaYmd(-10),
          totalDays: 1,
          reason: 'Pengurusan perpanjangan dokumen kependudukan',
          status: 'approved',
          adminNote: 'Disetujui sesuai jadwal tim',
          reviewedBy: 'Hendra Pratama (Demo HR)',
          reviewedAt: new Date(),
        },
      ]);
    }
  }

  return {
    admin: adminRows[0] ?? null,
    employee: rina ?? null,
  };
}
