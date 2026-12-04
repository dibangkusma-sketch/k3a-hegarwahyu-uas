import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { formatDateDDMMMYYYY, formatRupiah } from '../../lib/date.ts';
import { WorkDaysMap, WorkScheduleDTO } from '../../types/hrm.ts';

interface BackofficeScheduleProps {
  onNotify: (msg: string) => void;
  onCompanyNameUpdated: (name: string) => void;
}

const DAY_LABELS: { key: keyof WorkDaysMap; label: string }[] = [
  { key: 'mon', label: 'Senin' },
  { key: 'tue', label: 'Selasa' },
  { key: 'wed', label: 'Rabu' },
  { key: 'thu', label: 'Kamis' },
  { key: 'fri', label: 'Jumat' },
  { key: 'sat', label: 'Sabtu' },
  { key: 'sun', label: 'Minggu' },
];

export const BackofficeSchedule: React.FC<BackofficeScheduleProps> = ({
  onNotify,
  onCompanyNameUpdated,
}) => {
  const [schedule, setSchedule] = useState<WorkScheduleDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ schedule: WorkScheduleDTO }>('/api/admin/schedule')
      .then((res) => setSchedule(res.schedule))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedule) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ schedule: WorkScheduleDTO }>('/api/admin/schedule', {
        method: 'PUT',
        body: JSON.stringify(schedule),
      });
      setSchedule(res.schedule);
      onCompanyNameUpdated(res.schedule.companyName);
      onNotify('Pengaturan hari, jam kerja, dan potongan keterlambatan berhasil disimpan.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !schedule) {
    return <div className="p-6 text-sm text-slate-500">Memuat pengaturan jam kerja...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Data Hari &amp; Jam Kerja</h2>
        <p className="mt-1 text-sm text-slate-600">
          Atur jam masuk/pulang baku, hari kerja aktif, toleransi keterlambatan, dan kebijakan
          potongan keterlambatan opsional.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nama Perusahaan
            </label>
            <input
              type="text"
              required
              value={schedule.companyName}
              onChange={(e) => setSchedule({ ...schedule, companyName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Toleransi Keterlambatan (Menit)
            </label>
            <input
              type="number"
              min={0}
              max={180}
              value={schedule.lateToleranceMinutes}
              onChange={(e) =>
                setSchedule({ ...schedule, lateToleranceMinutes: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono-tabular outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Jam Masuk Baku (WIB)
            </label>
            <input
              type="time"
              required
              value={schedule.workStartTime}
              onChange={(e) => setSchedule({ ...schedule, workStartTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono-tabular outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Jam Pulang Baku (WIB)
            </label>
            <input
              type="time"
              required
              value={schedule.workEndTime}
              onChange={(e) => setSchedule({ ...schedule, workEndTime: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono-tabular outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold text-slate-700">Hari Kerja Aktif</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-7">
            {DAY_LABELS.map((d) => {
              const active = schedule.workDays[d.key];
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() =>
                    setSchedule({
                      ...schedule,
                      workDays: { ...schedule.workDays, [d.key]: !active },
                    })
                  }
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <span>{d.label}</span>
                  <span className="mt-0.5 text-[10px] font-normal">
                    {active ? 'Kerja' : 'Libur'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Potongan Keterlambatan Opsional
              </p>
              <p className="text-xs text-slate-500">
                Jika aktif, karyawan yang Clock-In melewati batas toleransi akan dikenai potongan
                harian otomatis.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={schedule.lateDeductionEnabled}
                onChange={(e) =>
                  setSchedule({ ...schedule, lateDeductionEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-emerald-600"
              />
              <span className="text-sm font-medium text-slate-800">
                {schedule.lateDeductionEnabled ? 'Aktif' : 'Nonaktif'}
              </span>
            </label>
          </div>

          {schedule.lateDeductionEnabled && (
            <div className="mt-4 max-w-xs">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nominal Potongan Default (Rp / keterlambatan)
              </label>
              <input
                type="number"
                min={0}
                value={schedule.defaultLateDeductionAmount}
                onChange={(e) =>
                  setSchedule({ ...schedule, defaultLateDeductionAmount: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono-tabular outline-none focus:border-emerald-600"
              />
              <p className="mt-1 text-xs text-slate-500">
                Saat ini: {formatRupiah(schedule.defaultLateDeductionAmount)} (jika jabatan tidak
                menetapkan tarif khusus).
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500 font-mono-tabular">
            Terakhir diperbarui: {formatDateDDMMMYYYY(schedule.updatedAt)}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
