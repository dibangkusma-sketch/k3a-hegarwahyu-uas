import React, { useState } from 'react';
import { KeyRound, LogOut, Smartphone, User } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { formatDateDDMMMYYYY, formatRupiah } from '../../lib/date.ts';
import { EssDashboardDTO } from '../../types/hrm.ts';
import { PWAInstallButton } from '../PWAComponents.tsx';

interface MobileProfileProps {
  dashboard: EssDashboardDTO;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export const MobileProfile: React.FC<MobileProfileProps> = ({
  dashboard,
  onLogout,
  onNotify,
}) => {
  const { employee, schedule } = dashboard;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSaving(true);
    try {
      await apiFetch('/api/ess/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      onNotify('Password akun ESS Anda berhasil diperbarui.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Gagal mengubah password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900">Profil, Biodata &amp; Gaji</h1>
        <p className="text-xs text-slate-500">
          Biodata karyawan, tarif harian, dan keamanan akun ESS.
        </p>
      </div>

      {/* Biodata Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white">
            <User className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900">{employee.fullName}</h2>
            <p className="truncate text-xs text-slate-500">
              {employee.positionTitle} · {employee.department}
            </p>
          </div>
        </div>

        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">NIP / Kode</dt>
            <dd className="font-mono-tabular font-semibold text-slate-900">
              {employee.employeeCode}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Email Login ESS</dt>
            <dd className="font-medium text-slate-900 truncate">{employee.email}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Tanggal Bergabung</dt>
            <dd className="font-mono-tabular font-medium text-slate-900">
              {formatDateDDMMMYYYY(employee.joinDate)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">No. Telepon</dt>
            <dd className="font-mono-tabular text-slate-900">{employee.phone || '-'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Rekening</dt>
            <dd className="font-mono-tabular text-slate-900">
              {employee.bankName || employee.bankAccount
                ? `${employee.bankName} ${employee.bankAccount}`
                : '-'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Alamat</dt>
            <dd className="text-right text-slate-900 max-w-[60%]">{employee.address || '-'}</dd>
          </div>
        </dl>
      </section>

      {/* Salary Structure */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Struktur Gaji Harian
        </h2>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Tarif Harian</span>
            <span className="font-mono-tabular font-bold text-emerald-700">
              {formatRupiah(employee.effectiveDailyRate)} / hari
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Potongan Telat</span>
            <span className="font-mono-tabular text-slate-900">
              {schedule.lateDeductionEnabled
                ? formatRupiah(
                    employee.lateDeductionPerIncident > 0
                      ? employee.lateDeductionPerIncident
                      : schedule.defaultLateDeductionAmount,
                  )
                : 'Tidak Berlaku'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Jam Kerja Baku</span>
            <span className="font-mono-tabular text-slate-900">
              {schedule.workStartTime}–{schedule.workEndTime} WIB
            </span>
          </div>
        </div>
      </section>

      {/* Change Password */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-emerald-600" />
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Ubah Password ESS
          </h2>
        </div>

        {errMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {errMsg}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="space-y-2.5">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Password saat ini"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Password baru (min. 6 karakter)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Perbarui Password'}
          </button>
        </form>
      </section>

      {/* PWA & Logout */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <Smartphone className="h-4 w-4 text-emerald-600" />
          <span>Aplikasi Mobile PWA &amp; Akun</span>
        </div>
        <div className="flex flex-col gap-2">
          <PWAInstallButton variant="primary" />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </section>
    </div>
  );
};
