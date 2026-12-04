import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  calculateDaysInclusive,
  formatDateDDMMMYYYY,
  getJakartaDateString,
} from '../../lib/date.ts';
import { LeaveRequestDTO } from '../../types/hrm.ts';
import { FormattedDateInput } from '../FormattedDateInput.tsx';

interface MobileLeavesProps {
  onUpdated: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const LEAVE_LABELS: Record<LeaveRequestDTO['leaveType'], string> = {
  cuti_tahunan: 'Cuti Tahunan',
  sakit: 'Izin Sakit',
  izin: 'Izin Pribadi',
};

export const MobileLeaves: React.FC<MobileLeavesProps> = ({ onUpdated, onNotify }) => {
  const [leaves, setLeaves] = useState<LeaveRequestDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'cuti_tahunan' | 'sakit' | 'izin'>('cuti_tahunan');
  const [startDate, setStartDate] = useState(getJakartaDateString());
  const [endDate, setEndDate] = useState(getJakartaDateString());
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadLeaves = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ leaves: LeaveRequestDTO[] }>('/api/ess/leaves');
      setLeaves(res.leaves);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/ess/leaves', {
        method: 'POST',
        body: JSON.stringify({ leaveType, startDate, endDate, reason }),
      });
      setModalOpen(false);
      setReason('');
      await Promise.all([loadLeaves(), onUpdated()]);
      onNotify('Pengajuan cuti berhasil dikirim ke HR untuk persetujuan.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = leaves.filter((l) => l.status === 'pending').length;
  const approvedCount = leaves.filter((l) => l.status === 'approved').length;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pengajuan Cuti &amp; Izin</h1>
          <p className="text-xs text-slate-500">
            {pendingCount} menunggu · {approvedCount} disetujui
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Ajukan Cuti</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Memuat riwayat cuti...
        </div>
      ) : leaves.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">Belum ada pengajuan cuti</p>
          <p className="mt-1 text-xs text-slate-500">
            Ketuk tombol "Ajukan Cuti" bila berhalangan hadir atau mengajukan cuti tahunan.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {leaves.map((lv) => (
            <article
              key={lv.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{LEAVE_LABELS[lv.leaveType]}</p>
                  <p className="mt-0.5 font-mono-tabular text-xs text-slate-600">
                    {formatDateDDMMMYYYY(lv.startDate)} – {formatDateDDMMMYYYY(lv.endDate)} ·{' '}
                    {lv.totalDays} hari
                  </p>
                </div>
                <span
                  className={`text-xs font-bold ${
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
              <p className="text-xs leading-relaxed text-slate-600">{lv.reason}</p>
              {lv.adminNote && (
                <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">
                  Catatan HR: {lv.adminNote}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Create Leave Modal / Sheet */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Formulir Pengajuan Cuti</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Jenis Pengajuan
                </label>
                <select
                  value={leaveType}
                  onChange={(e) =>
                    setLeaveType(e.target.value as 'cuti_tahunan' | 'sakit' | 'izin')
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="cuti_tahunan">Cuti Tahunan</option>
                  <option value="sakit">Izin Sakit</option>
                  <option value="izin">Izin Pribadi</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormattedDateInput
                  label="Mulai (DD-MMM-YYYY)"
                  value={startDate}
                  onChange={(val) => {
                    setStartDate(val);
                    if (val > endDate) setEndDate(val);
                  }}
                />
                <FormattedDateInput
                  label="Selesai (DD-MMM-YYYY)"
                  value={endDate}
                  min={startDate}
                  onChange={setEndDate}
                />
              </div>

              <p className="text-xs font-mono-tabular text-emerald-700">
                Total durasi: {calculateDaysInclusive(startDate, endDate)} hari kalender
              </p>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Alasan Pengajuan *
                </label>
                <textarea
                  required
                  minLength={4}
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Jelaskan keperluan cuti atau izin Anda..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Mengirim...' : 'Kirim Pengajuan Cuti'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
