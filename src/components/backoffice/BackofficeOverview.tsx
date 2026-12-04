import React, { useEffect, useState } from 'react';
import { ArrowRight, Camera, Clock, Users, Wallet, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  formatDateDDMMMYYYY,
  formatRupiah,
  formatTimeHHMM,
  getJakartaDateString,
} from '../../lib/date.ts';
import { AttendanceLogDTO, LeaveRequestDTO } from '../../types/hrm.ts';
import { FormattedDateInput } from '../FormattedDateInput.tsx';
import type { BackofficeSection } from './BackofficeShell.tsx';

interface OverviewResponse {
  targetDate: string;
  companyName: string;
  stats: {
    activeEmployees: number;
    presentOnDate: number;
    lateOnDate: number;
    pendingLeaves: number;
    estimatedMonthPayroll: number;
  };
  recentAttendance: AttendanceLogDTO[];
  pendingLeaveItems: LeaveRequestDTO[];
}

interface BackofficeOverviewProps {
  onNavigate: (section: BackofficeSection) => void;
}

export const BackofficeOverview: React.FC<BackofficeOverviewProps> = ({ onNavigate }) => {
  const [targetDate, setTargetDate] = useState(getJakartaDateString());
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<AttendanceLogDTO | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiFetch<OverviewResponse>(`/api/admin/overview?date=${encodeURIComponent(targetDate)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [targetDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Ringkasan Operasional HR</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau kehadiran selfie harian, persetujuan cuti, dan estimasi beban payroll harian.
          </p>
        </div>
        <FormattedDateInput
          label="Tanggal Pantauan"
          value={targetDate}
          onChange={setTargetDate}
          className="w-full sm:w-52"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Karyawan Aktif</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold font-mono-tabular text-slate-900">
            {loading ? '—' : data?.stats.activeEmployees ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Terdaftar di portal ESS</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Hadir ({formatDateDDMMMYYYY(targetDate)})</span>
            <Clock className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold font-mono-tabular text-emerald-700">
            {loading ? '—' : data?.stats.presentOnDate ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {loading ? '...' : `${data?.stats.lateOnDate ?? 0} karyawan terlambat`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Cuti Menunggu Approval</span>
            <ArrowRight className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold font-mono-tabular text-amber-700">
            {loading ? '—' : data?.stats.pendingLeaves ?? 0}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('attendance_leaves')}
            className="mt-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Tinjau pengajuan cuti
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Akumulasi Payroll Bulan Ini</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-xl font-bold font-mono-tabular text-slate-900">
            {loading ? '—' : formatRupiah(data?.stats.estimatedMonthPayroll ?? 0)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('payroll')}
            className="mt-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Kelola payroll harian
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Attendance with Selfie */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Presensi Tanggal {formatDateDDMMMYYYY(targetDate)}
              </h3>
              <p className="text-xs text-slate-500">
                Klik pratinjau selfie untuk memverifikasi foto Clock-In &amp; Clock-Out.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance_leaves')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
            >
              Semua Log
            </button>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-500">Memuat data presensi...</div>
          ) : !data || data.recentAttendance.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                Belum ada catatan presensi pada {formatDateDDMMMYYYY(targetDate)}.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Data akan muncul otomatis saat karyawan melakukan Clock-In selfie dari Mobile PWA.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Karyawan</th>
                    <th className="px-4 py-3 font-medium">Clock-In</th>
                    <th className="px-4 py-3 font-medium">Clock-Out</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Foto Selfie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentAttendance.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{row.employeeName}</p>
                        <p className="text-xs text-slate-500">
                          {row.employeeCode} · {row.positionTitle}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-700">
                        {formatTimeHHMM(row.clockInAt)}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-slate-700">
                        {row.clockOutAt ? formatTimeHHMM(row.clockOutAt) : 'Belum pulang'}
                      </td>
                      <td className="px-4 py-3">
                        {row.isLate ? (
                          <span className="text-xs font-semibold text-amber-700">
                            Terlambat ({row.lateMinutes} mnt)
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">Tepat Waktu</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(row)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Camera className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Lihat Foto</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Pending Leaves Quick Queue */}
        <section className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-base font-semibold text-slate-900">Antrean Approval Cuti</h3>
            <button
              type="button"
              onClick={() => onNavigate('attendance_leaves')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Kelola
            </button>
          </div>
          {loading ? (
            <div className="p-5 text-sm text-slate-500">Memuat pengajuan...</div>
          ) : !data || data.pendingLeaveItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Tidak ada pengajuan cuti yang menunggu persetujuan.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.pendingLeaveItems.map((lv) => (
                <div key={lv.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{lv.employeeName}</p>
                    <span className="font-mono-tabular text-xs font-semibold text-amber-700">
                      {lv.totalDays} hari
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 font-mono-tabular">
                    {formatDateDDMMMYYYY(lv.startDate)} – {formatDateDDMMMYYYY(lv.endDate)}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{lv.reason}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Selfie Photo Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewPhoto.employeeName}</h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {formatDateDDMMMYYYY(previewPhoto.workDate)} · {previewPhoto.positionTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-700">
                  Selfie Clock-In ({formatTimeHHMM(previewPhoto.clockInAt)})
                </p>
                <img
                  src={previewPhoto.clockInPhoto}
                  alt="Selfie Clock-In"
                  referrerPolicy="no-referrer"
                  className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
                />
                {previewPhoto.clockInNote && (
                  <p className="mt-2 text-xs text-slate-600">Catatan: {previewPhoto.clockInNote}</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-700">
                  Selfie Clock-Out (
                  {previewPhoto.clockOutAt ? formatTimeHHMM(previewPhoto.clockOutAt) : 'Belum'})
                </p>
                {previewPhoto.clockOutPhoto ? (
                  <img
                    src={previewPhoto.clockOutPhoto}
                    alt="Selfie Clock-Out"
                    referrerPolicy="no-referrer"
                    className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
                  />
                ) : (
                  <div className="mt-2 flex aspect-square w-full items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
                    Belum melakukan Clock-Out
                  </div>
                )}
                {previewPhoto.clockOutNote && (
                  <p className="mt-2 text-xs text-slate-600">
                    Catatan: {previewPhoto.clockOutNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
