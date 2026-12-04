import React from 'react';
import { ArrowRight, CalendarDays, Camera, Clock, Wallet } from 'lucide-react';
import {
  formatDateDDMMMYYYY,
  formatDayAndDateDDMMMYYYY,
  formatMonthYearMMMYYYY,
  formatRupiah,
  formatTimeHHMM,
} from '../../lib/date.ts';
import { EssDashboardDTO } from '../../types/hrm.ts';
import type { MobileTab } from './MobileShell.tsx';

interface MobileHomeProps {
  dashboard: EssDashboardDTO;
  onNavigate: (tab: MobileTab) => void;
}

export const MobileHome: React.FC<MobileHomeProps> = ({ dashboard, onNavigate }) => {
  const { employee, schedule, todayDate, todayAttendance, monthSummary, recentLeaves } = dashboard;

  const isClockedIn = Boolean(todayAttendance);
  const isClockedOut = Boolean(todayAttendance?.clockOutAt);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium text-slate-500">
          {formatDayAndDateDDMMMYYYY(todayDate)}
        </p>
        <h1 className="mt-0.5 text-xl font-bold text-slate-900">
          Halo, {employee.fullName.split(' ')[0]}
        </h1>
        <p className="text-xs text-slate-500">
          {employee.positionTitle} · {employee.employeeCode}
        </p>
      </div>

      {/* Fintech Balance Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-100">
              Estimasi Gaji Bersih ({formatMonthYearMMMYYYY(monthSummary.monthKey)})
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono-tabular tracking-tight">
              {formatRupiah(monthSummary.netPay)}
            </p>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Wallet className="h-4 w-4 text-white" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-[11px]">
          <div>
            <p className="text-emerald-100/80">Tarif Harian</p>
            <p className="mt-0.5 font-mono-tabular font-semibold">
              {formatRupiah(employee.effectiveDailyRate)}
            </p>
          </div>
          <div>
            <p className="text-emerald-100/80">Hadir</p>
            <p className="mt-0.5 font-mono-tabular font-semibold">
              {monthSummary.daysPresent} hari
            </p>
          </div>
          <div>
            <p className="text-emerald-100/80">Potongan</p>
            <p className="mt-0.5 font-mono-tabular font-semibold">
              -{formatRupiah(monthSummary.totalDeduction)}
            </p>
          </div>
        </div>
      </section>

      {/* Today's Shift & Primary Clock-In / Clock-Out CTA */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-500">Presensi Hari Ini</p>
          <span className="font-mono-tabular text-[11px] font-semibold text-slate-700">
            Shift {schedule.workStartTime} – {schedule.workEndTime}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Masuk (Clock-In)</p>
            <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900">
              {todayAttendance ? formatTimeHHMM(todayAttendance.clockInAt) : '--:--'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">Pulang (Clock-Out)</p>
            <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900">
              {todayAttendance?.clockOutAt ? formatTimeHHMM(todayAttendance.clockOutAt) : '--:--'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('presensi')}
          className={`mt-3.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] ${
            isClockedOut
              ? 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          <Camera className="h-4 w-4" />
          <span>
            {!isClockedIn
              ? 'Selfie & Clock-In Sekarang'
              : !isClockedOut
                ? 'Selfie & Clock-Out Sekarang'
                : 'Lihat Bukti Selfie Hari Ini'}
          </span>
        </button>
      </section>

      {/* Quick Shortcuts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Akses Cepat</h2>
        <div className="mt-2 divide-y divide-slate-100">
          <button
            type="button"
            onClick={() => onNavigate('cuti')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left transition hover:bg-slate-50/70"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Ajukan Cuti / Izin</p>
                <p className="text-[11px] text-slate-500">Cuti tahunan, sakit, atau izin</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left transition hover:bg-slate-50/70"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Laporan &amp; Slip Gaji</p>
                <p className="text-[11px] text-slate-500">Rekap kehadiran &amp; gaji harian</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      </section>

      {/* Recent Leaves */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Status Cuti Terakhir
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('cuti')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Semua
          </button>
        </div>
        {recentLeaves.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Belum ada pengajuan cuti tercatat.</p>
        ) : (
          <div className="mt-2 divide-y divide-slate-100">
            {recentLeaves.slice(0, 3).map((lv) => (
              <div key={lv.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 font-mono-tabular">
                    {formatDateDDMMMYYYY(lv.startDate)} – {formatDateDDMMMYYYY(lv.endDate)}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{lv.reason}</p>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold ${
                    lv.status === 'approved'
                      ? 'text-emerald-700'
                      : lv.status === 'rejected'
                        ? 'text-red-600'
                        : 'text-amber-700'
                  }`}
                >
                  {lv.status === 'approved'
                    ? 'Disetujui'
                    : lv.status === 'rejected'
                      ? 'Ditolak'
                      : 'Menunggu'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
