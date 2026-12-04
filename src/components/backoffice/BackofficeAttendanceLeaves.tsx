import React, { useEffect, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  formatDateDDMMMYYYY,
  formatRupiah,
  formatTimeHHMM,
  getJakartaMonthString,
  getMonthStartEnd,
} from '../../lib/date.ts';
import { AttendanceLogDTO, EmployeeDTO, LeaveRequestDTO } from '../../types/hrm.ts';
import { FormattedDateInput } from '../FormattedDateInput.tsx';

interface BackofficeAttendanceLeavesProps {
  onNotify: (msg: string) => void;
}

const LEAVE_LABELS: Record<LeaveRequestDTO['leaveType'], string> = {
  cuti_tahunan: 'Cuti Tahunan',
  sakit: 'Izin Sakit',
  izin: 'Izin Pribadi',
};

export const BackofficeAttendanceLeaves: React.FC<BackofficeAttendanceLeavesProps> = ({
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'attendance' | 'leaves'>('attendance');

  // Attendance state
  const defRange = getMonthStartEnd(getJakartaMonthString());
  const [startDate, setStartDate] = useState(defRange.startDate);
  const [endDate, setEndDate] = useState(defRange.endDate);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [employees, setEmployees] = useState<EmployeeDTO[]>([]);
  const [logs, setLogs] = useState<AttendanceLogDTO[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [photoModal, setPhotoModal] = useState<AttendanceLogDTO | null>(null);

  // Leaves state
  const [leaveFilter, setLeaveFilter] = useState('');
  const [leaves, setLeaves] = useState<LeaveRequestDTO[]>([]);
  const [loadingLeaves, setLoadingLeaves] = useState(true);
  const [decisionModal, setDecisionModal] = useState<{
    leave: LeaveRequestDTO;
    action: 'approved' | 'rejected';
  } | null>(null);
  const [adminNote, setAdminNote] = useState('');

  useEffect(() => {
    apiFetch<{ employees: EmployeeDTO[] }>('/api/admin/employees').then((r) =>
      setEmployees(r.employees),
    );
  }, []);

  const loadAttendance = async () => {
    setLoadingLogs(true);
    try {
      const qs = new URLSearchParams({
        startDate,
        endDate,
        ...(employeeFilter ? { employeeId: employeeFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      const res = await apiFetch<{ logs: AttendanceLogDTO[] }>(`/api/admin/attendance?${qs}`);
      setLogs(res.logs);
    } finally {
      setLoadingLogs(false);
    }
  };

  const loadLeaves = async () => {
    setLoadingLeaves(true);
    try {
      const qs = leaveFilter ? `?status=${encodeURIComponent(leaveFilter)}` : '';
      const res = await apiFetch<{ leaves: LeaveRequestDTO[] }>(`/api/admin/leaves${qs}`);
      setLeaves(res.leaves);
    } finally {
      setLoadingLeaves(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, [startDate, endDate, employeeFilter, statusFilter]);

  useEffect(() => {
    loadLeaves();
  }, [leaveFilter]);

  const submitLeaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionModal) return;
    try {
      await apiFetch(`/api/admin/leaves/${decisionModal.leave.id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: decisionModal.action,
          adminNote,
        }),
      });
      onNotify(
        decisionModal.action === 'approved'
          ? `Pengajuan cuti ${decisionModal.leave.employeeName} disetujui.`
          : `Pengajuan cuti ${decisionModal.leave.employeeName} ditolak.`,
      );
      setDecisionModal(null);
      setAdminNote('');
      await loadLeaves();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses keputusan cuti.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Data Kehadiran &amp; Cuti Approval</h2>
          <p className="mt-1 text-sm text-slate-600">
            Verifikasi foto selfie Clock-In &amp; Clock-Out serta setujui atau tolak pengajuan
            cuti karyawan.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Log Kehadiran &amp; Selfie
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaves')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'leaves' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Approval Cuti ({leaves.filter((l) => l.status === 'pending').length})
          </button>
        </div>
      </div>

      {subTab === 'attendance' ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormattedDateInput label="Dari Tanggal" value={startDate} onChange={setStartDate} />
            <FormattedDateInput label="Sampai Tanggal" value={endDate} onChange={setEndDate} />
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Karyawan</label>
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-600"
              >
                <option value="">Semua Karyawan</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-600"
              >
                <option value="">Semua Status</option>
                <option value="present">Tepat Waktu</option>
                <option value="late">Terlambat</option>
              </select>
            </div>
          </div>

          {loadingLogs ? (
            <div className="p-6 text-sm text-slate-500">Memuat riwayat kehadiran...</div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Tidak ada catatan kehadiran pada rentang tanggal ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Tanggal</th>
                    <th className="px-4 py-3 font-medium">Karyawan</th>
                    <th className="px-4 py-3 font-medium">Masuk / Pulang</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Hak Gaji Hari Ini</th>
                    <th className="px-5 py-3 font-medium text-right">Bukti Selfie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-mono-tabular text-xs font-semibold text-slate-700">
                        {formatDateDDMMMYYYY(log.workDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">{log.employeeName}</p>
                        <p className="text-xs text-slate-500">
                          {log.employeeCode} · {log.positionTitle}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-700">
                        {formatTimeHHMM(log.clockInAt)} –{' '}
                        {log.clockOutAt ? formatTimeHHMM(log.clockOutAt) : 'Belum pulang'}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.isLate ? (
                          <span className="text-xs font-semibold text-amber-700">
                            Terlambat {log.lateMinutes} mnt
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700">Tepat Waktu</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-tabular">
                        <p className="font-semibold text-slate-900">
                          {formatRupiah(
                            Math.max(0, log.dailyRateSnapshot - log.lateDeductionSnapshot),
                          )}
                        </p>
                        {log.lateDeductionSnapshot > 0 && (
                          <p className="text-[11px] text-red-600">
                            Potongan -{formatRupiah(log.lateDeductionSnapshot)}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPhotoModal(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Camera className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Selfie</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {[
                { key: '', label: 'Semua' },
                { key: 'pending', label: 'Menunggu' },
                { key: 'approved', label: 'Disetujui' },
                { key: 'rejected', label: 'Ditolak' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setLeaveFilter(f.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    leaveFilter === f.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loadingLeaves ? (
            <div className="p-6 text-sm text-slate-500">Memuat pengajuan cuti...</div>
          ) : leaves.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data pengajuan cuti pada filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Karyawan</th>
                    <th className="px-4 py-3 font-medium">Jenis &amp; Alasan</th>
                    <th className="px-4 py-3 font-medium">Rentang Tanggal</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Keputusan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.map((lv) => (
                    <tr key={lv.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{lv.employeeName}</p>
                        <p className="text-xs text-slate-500">
                          {lv.employeeCode} · {lv.positionTitle}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-medium text-slate-900">{LEAVE_LABELS[lv.leaveType]}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{lv.reason}</p>
                        {lv.adminNote && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Catatan HR: {lv.adminNote}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-700">
                        <p>
                          {formatDateDDMMMYYYY(lv.startDate)} – {formatDateDDMMMYYYY(lv.endDate)}
                        </p>
                        <p className="text-slate-500">{lv.totalDays} hari kalender</p>
                      </td>
                      <td className="px-4 py-3.5">
                        {lv.status === 'pending' && (
                          <span className="text-xs font-semibold text-amber-700">Menunggu</span>
                        )}
                        {lv.status === 'approved' && (
                          <span className="text-xs font-semibold text-emerald-700">Disetujui</span>
                        )}
                        {lv.status === 'rejected' && (
                          <span className="text-xs font-semibold text-red-700">Ditolak</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {lv.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionModal({ leave: lv, action: 'approved' });
                                setAdminNote('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Setujui</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionModal({ leave: lv, action: 'rejected' });
                                setAdminNote('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Tolak</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">
                            {lv.reviewedBy ? `Oleh ${lv.reviewedBy}` : 'Selesai'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Selfie Photo Modal */}
      {photoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{photoModal.employeeName}</h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {formatDateDDMMMYYYY(photoModal.workDate)} · {photoModal.positionTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-700">
                  Clock-In ({formatTimeHHMM(photoModal.clockInAt)})
                </p>
                <img
                  src={photoModal.clockInPhoto}
                  alt="Selfie Clock-In"
                  referrerPolicy="no-referrer"
                  className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
                />
                {photoModal.clockInNote && (
                  <p className="mt-2 text-xs text-slate-600">{photoModal.clockInNote}</p>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-700">
                  Clock-Out (
                  {photoModal.clockOutAt ? formatTimeHHMM(photoModal.clockOutAt) : 'Belum'})
                </p>
                {photoModal.clockOutPhoto ? (
                  <img
                    src={photoModal.clockOutPhoto}
                    alt="Selfie Clock-Out"
                    referrerPolicy="no-referrer"
                    className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
                  />
                ) : (
                  <div className="mt-2 flex aspect-square w-full items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
                    Belum Clock-Out
                  </div>
                )}
                {photoModal.clockOutNote && (
                  <p className="mt-2 text-xs text-slate-600">{photoModal.clockOutNote}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Decision Modal */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {decisionModal.action === 'approved' ? 'Setujui Pengajuan Cuti' : 'Tolak Pengajuan Cuti'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {decisionModal.leave.employeeName} ·{' '}
              {formatDateDDMMMYYYY(decisionModal.leave.startDate)} –{' '}
              {formatDateDDMMMYYYY(decisionModal.leave.endDate)}
            </p>
            <form onSubmit={submitLeaveDecision} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Catatan Manajemen (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Tambahkan catatan untuk karyawan..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`rounded-xl px-4 py-2 text-sm font-semibold text-white ${
                    decisionModal.action === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  Konfirmasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
