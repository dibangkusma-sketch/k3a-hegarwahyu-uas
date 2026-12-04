import React, { useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  formatDateDDMMMYYYY,
  formatMonthYearMMMYYYY,
  formatRupiah,
  formatTimeHHMM,
  getJakartaMonthString,
} from '../../lib/date.ts';
import { AttendanceLogDTO, EssDashboardDTO } from '../../types/hrm.ts';

interface PayslipDTO {
  id: number;
  periodLabel: string;
  startDate: string;
  endDate: string;
  daysPresent: number;
  lateCount: number;
  dailyRate: number;
  grossPay: number;
  totalDeduction: number;
  netPay: number;
  finalizedAt: string | null;
}

interface MobileReportsProps {
  dashboard: EssDashboardDTO;
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const MobileReports: React.FC<MobileReportsProps> = () => {
  const [subTab, setSubTab] = useState<'attendance' | 'payslips'>('attendance');
  const [month, setMonth] = useState(getJakartaMonthString());
  const [filter, setFilter] = useState<'all' | 'present' | 'late'>('all');
  const [logs, setLogs] = useState<AttendanceLogDTO[]>([]);
  const [summary, setSummary] = useState({
    daysPresent: 0,
    lateCount: 0,
    grossPay: 0,
    totalDeduction: 0,
    netPay: 0,
  });
  const [loading, setLoading] = useState(true);
  const [payslips, setPayslips] = useState<PayslipDTO[]>([]);
  const [photoModal, setPhotoModal] = useState<AttendanceLogDTO | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<{
      summary: typeof summary;
      logs: AttendanceLogDTO[];
    }>(`/api/ess/attendance/history?month=${encodeURIComponent(month)}`)
      .then((res) => {
        setSummary(res.summary);
        setLogs(res.logs);
      })
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    apiFetch<{ payslips: PayslipDTO[] }>('/api/ess/payslips').then((res) =>
      setPayslips(res.payslips),
    );
  }, []);

  const filteredLogs = logs.filter((l) => {
    if (filter === 'present') return !l.isLate;
    if (filter === 'late') return l.isLate;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Laporan &amp; Gaji Harian</h1>
          <p className="text-xs text-slate-500">
            Rekap presensi selfie bulanan dan slip gaji resmi.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Riwayat Harian
          </button>
          <button
            type="button"
            onClick={() => setSubTab('payslips')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === 'payslips' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Slip Gaji ({payslips.length})
          </button>
        </div>
      </div>

      {subTab === 'attendance' ? (
        <>
          {/* Month Selector & Summary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono-tabular text-sm font-bold text-slate-900">
                {formatMonthYearMMMYYYY(month)}
              </span>
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-center">
              <div>
                <p className="text-[11px] text-slate-500">Hadir</p>
                <p className="mt-0.5 text-base font-bold font-mono-tabular text-slate-900">
                  {summary.daysPresent} hr
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Potongan</p>
                <p className="mt-0.5 text-base font-bold font-mono-tabular text-red-600">
                  -{formatRupiah(summary.totalDeduction)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Bersih</p>
                <p className="mt-0.5 text-base font-bold font-mono-tabular text-emerald-700">
                  {formatRupiah(summary.netPay)}
                </p>
              </div>
            </div>
          </section>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'present', label: 'Tepat Waktu' },
              { id: 'late', label: 'Terlambat' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id as 'all' | 'present' | 'late')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Memuat riwayat presensi...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Tidak ada data presensi pada bulan ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div>
                    <p className="font-mono-tabular text-xs font-bold text-slate-900">
                      {formatDateDDMMMYYYY(log.workDate)}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs text-slate-500">
                      {formatTimeHHMM(log.clockInAt)} –{' '}
                      {log.clockOutAt ? formatTimeHHMM(log.clockOutAt) : 'Belum pulang'}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] font-semibold ${
                        log.isLate ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {log.isLate ? `Terlambat ${log.lateMinutes} mnt` : 'Tepat Waktu'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono-tabular text-sm font-bold text-slate-900">
                        {formatRupiah(
                          Math.max(0, log.dailyRateSnapshot - log.lateDeductionSnapshot),
                        )}
                      </p>
                      {log.lateDeductionSnapshot > 0 && (
                        <p className="font-mono-tabular text-[11px] text-red-600">
                          -{formatRupiah(log.lateDeductionSnapshot)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPhotoModal(log)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                      aria-label="Lihat foto selfie"
                    >
                      <Camera className="h-4 w-4 text-emerald-600" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : payslips.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Belum ada slip gaji yang difinalisasi oleh tim HR Backoffice.
        </div>
      ) : (
        <div className="space-y-3">
          {payslips.map((ps) => (
            <article
              key={ps.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{ps.periodLabel}</h3>
                  <p className="font-mono-tabular text-xs text-slate-500">
                    {formatDateDDMMMYYYY(ps.startDate)} – {formatDateDDMMMYYYY(ps.endDate)}
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-700">Final</span>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Gaji Harian ({ps.daysPresent} hr × {formatRupiah(ps.dailyRate)})
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {formatRupiah(ps.grossPay)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Potongan Telat ({ps.lateCount}x)</span>
                  <span className="font-mono-tabular font-semibold text-red-600">
                    -{formatRupiah(ps.totalDeduction)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold">
                  <span className="text-slate-900">Total Diterima</span>
                  <span className="font-mono-tabular text-emerald-700">
                    {formatRupiah(ps.netPay)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {photoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <p className="font-mono-tabular text-sm font-bold text-slate-900">
                Bukti Selfie · {formatDateDDMMMYYYY(photoModal.workDate)}
              </p>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="rounded-lg p-1.5 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Masuk ({formatTimeHHMM(photoModal.clockInAt)})
                </p>
                <img
                  src={photoModal.clockInPhoto}
                  alt="Selfie Masuk"
                  referrerPolicy="no-referrer"
                  className="mt-1.5 aspect-square w-full rounded-xl object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Pulang ({photoModal.clockOutAt ? formatTimeHHMM(photoModal.clockOutAt) : '-'})
                </p>
                {photoModal.clockOutPhoto ? (
                  <img
                    src={photoModal.clockOutPhoto}
                    alt="Selfie Pulang"
                    referrerPolicy="no-referrer"
                    className="mt-1.5 aspect-square w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="mt-1.5 flex aspect-square w-full items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500">
                    Belum Pulang
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
