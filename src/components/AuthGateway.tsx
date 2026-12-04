import React, { useEffect, useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Play,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { AuthUser } from '../types/hrm.ts';
import { PhoneFrame } from './mobile/PhoneFrame.tsx';
import { PWAInstallButton } from './PWAComponents.tsx';

interface AuthGatewayProps {
  defaultMode?: 'employee' | 'backoffice';
  hasAdmin: boolean;
  companyName: string;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onAdminBootstrapped: () => void;
}

type PortalMode = 'employee' | 'backoffice';

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  defaultMode = 'employee',
  hasAdmin,
  companyName,
  onAuthenticated,
  onAdminBootstrapped,
}) => {
  const [mode, setMode] = useState<PortalMode>(defaultMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminName, setAdminName] = useState('');
  const [companyInput, setCompanyInput] = useState(companyName || 'NusaHR Enterprise');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  const handleModeSwitch = (nextMode: PortalMode) => {
    setMode(nextMode);
    setError(null);
    setPassword('');
  };

  const handleDemoLogin = async (targetRole: 'employee' | 'admin') => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ role: targetRole }),
      });
      onAdminBootstrapped();
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan akun demo.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'employee') {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/employee/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.token, res.user);
      } else if (!hasAdmin) {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/admin/bootstrap', {
          method: 'POST',
          body: JSON.stringify({
            name: adminName,
            email,
            password,
            companyName: companyInput,
          }),
        });
        onAdminBootstrapped();
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/admin/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melakukan autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  // PORTRAIT SMARTPHONE VIEW FOR MOBILE APP KARYAWAN
  if (mode === 'employee') {
    return (
      <PhoneFrame
        topActionLabel="Beralih ke Backoffice (Lanskap)"
        onTopAction={() => handleModeSwitch('backoffice')}
      >
        <div className="flex flex-1 flex-col justify-between overflow-y-auto bg-slate-50 px-5 py-6">
          <div>
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white shadow-xs">
                  N
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{companyName || 'NusaHR'}</p>
                  <p className="text-[11px] text-slate-500">Portal Karyawan (ESS)</p>
                </div>
              </div>
              <PWAInstallButton variant="subtle" />
            </div>

            {/* Mode Switch */}
            <div
              role="tablist"
              aria-label="Pilih Portal Login"
              className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-200/70 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={true}
                onClick={() => handleModeSwitch('employee')}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-2xs"
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span>App Karyawan</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={false}
                onClick={() => handleModeSwitch('backoffice')}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Backoffice</span>
              </button>
            </div>

            {/* 1-Click Demo Login Card */}
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-bold text-emerald-900">Akses Cepat Demo Karyawan</p>
              <p className="mt-0.5 text-[11px] text-emerald-800/80">
                Masuk langsung sebagai <strong>Rina Wijaya</strong> untuk mencoba presensi selfie,
                cuti, dan gaji harian.
              </p>
              <button
                type="button"
                disabled={demoLoading || submitting}
                onClick={() => handleDemoLogin('employee')}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{demoLoading ? 'Menyiapkan Demo...' : 'Masuk Demo Karyawan (1-Klik)'}</span>
              </button>
              <p className="mt-2 text-center font-mono-tabular text-[10px] text-emerald-800/75">
                rina.wijaya@nusahr.id · DemoKaryawan123
              </p>
            </div>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-medium text-slate-400">atau login manual</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Karyawan
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@perusahaan.co.id"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || demoLoading}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {submitting ? 'Memproses...' : 'Masuk ke Mobile App ESS'}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Format Tanggal: DD-MMM-YYYY · Mobile PWA
          </p>
        </div>
      </PhoneFrame>
    );
  }

  // LANDSCAPE LAPTOP VIEW FOR BACKOFFICE MANAJEMEN
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white font-bold text-lg shadow-sm">
            N
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {companyName || 'NusaHR'}
          </span>
        </div>
        <PWAInstallButton variant="subtle" />
      </header>

      <main className="mx-auto my-8 grid w-full max-w-5xl items-stretch gap-8 lg:grid-cols-12">
        {/* Left Landscape Info Panel */}
        <section className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between rounded-3xl border border-slate-200 bg-white p-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Backoffice Manajemen · Tampilan Lanskap
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Kendalikan Karyawan, Jam Kerja, Approval Cuti, dan Payroll Harian.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Panel Backoffice terhubung langsung ke database PostgreSQL yang sama dengan Mobile
              App Karyawan. Kelola jabatan, atur email &amp; password login ESS karyawan, tinjau
              foto selfie Clock-In/Out, dan finalisasi penggajian harian dari satu dasbor lanskap.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
              Akses Cepat Demo Backoffice
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              Masuk langsung dengan 1 klik beserta data contoh karyawan, foto selfie kehadiran, dan
              pengajuan cuti siap uji.
            </p>
            <button
              type="button"
              disabled={demoLoading || submitting}
              onClick={() => handleDemoLogin('admin')}
              className="mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{demoLoading ? 'Menyiapkan Demo...' : 'Masuk Demo Admin Backoffice (1-Klik)'}</span>
            </button>
            <p className="mt-2 text-center font-mono-tabular text-[11px] text-emerald-800/80">
              admin.demo@nusahr.id · DemoAdmin123
            </p>
          </div>
        </section>

        {/* Right Switch & Admin Login Form */}
        <section className="lg:col-span-6 flex flex-col justify-center rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div
            role="tablist"
            aria-label="Pilih Portal Login"
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={() => handleModeSwitch('employee')}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-600 transition hover:text-slate-900 whitespace-nowrap"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>Mobile App Karyawan</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={true}
              onClick={() => handleModeSwitch('backoffice')}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 shadow-sm whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Backoffice Manajemen</span>
            </button>
          </div>

          {/* Mobile-only 1-click demo button when left column hidden */}
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 lg:hidden">
            <button
              type="button"
              disabled={demoLoading || submitting}
              onClick={() => handleDemoLogin('admin')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{demoLoading ? 'Menyiapkan Demo...' : 'Masuk Demo Admin Backoffice (1-Klik)'}</span>
            </button>
            <p className="mt-1.5 text-center font-mono-tabular text-[10px] text-emerald-800/80">
              admin.demo@nusahr.id · DemoAdmin123
            </p>
          </div>

          <div className="mt-6">
            {!hasAdmin ? (
              <>
                <h2 className="text-xl font-bold text-slate-900">Aktivasi Akun Admin Pertama</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Buat akun Admin utama Anda, atau gunakan tombol <strong>Masuk Demo Admin</strong>{' '}
                  untuk mencoba langsung dengan data contoh.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold text-slate-900">Masuk Panel Backoffice</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Masuk dengan email dan password manajemen Anda atau gunakan akses Demo 1-Klik.
                </p>
              </>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {!hasAdmin && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nama Perusahaan
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={companyInput}
                      onChange={(e) => setCompanyInput(e.target.value)}
                      placeholder="PT Nusa Karya Mandiri"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Nama Lengkap Admin
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Nama HR / Direktur"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Admin
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hr@perusahaan.co.id"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={!hasAdmin ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-11 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || demoLoading}
              className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Memproses...'
                : !hasAdmin
                  ? 'Aktifkan Akun Admin & Masuk'
                  : 'Masuk ke Backoffice'}
            </button>
          </form>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-xs text-slate-500">
        <span>{companyName || 'NusaHR'} · Backoffice Management</span>
        <span>Format Tanggal Global: DD-MMM-YYYY</span>
      </footer>
    </div>
  );
};
