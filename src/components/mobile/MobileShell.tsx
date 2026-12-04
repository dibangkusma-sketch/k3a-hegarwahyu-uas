import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Home,
  UserCircle2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { AuthUser, EssDashboardDTO } from '../../types/hrm.ts';
import { PhoneFrame } from './PhoneFrame.tsx';
import { MobileHome } from './MobileHome.tsx';
import { MobileAttendance } from './MobileAttendance.tsx';
import { MobileLeaves } from './MobileLeaves.tsx';
import { MobileReports } from './MobileReports.tsx';
import { MobileProfile } from './MobileProfile.tsx';

export type MobileTab = 'beranda' | 'presensi' | 'cuti' | 'laporan' | 'profil';

interface MobileShellProps {
  user: AuthUser;
  onLogout: () => void;
  onSwitchToBackoffice: () => void;
}

const TABS: { id: MobileTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'presensi', label: 'Presensi', icon: Camera },
  { id: 'cuti', label: 'Cuti', icon: CalendarPlus },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
  { id: 'profil', label: 'Profil', icon: UserCircle2 },
];

export const MobileShell: React.FC<MobileShellProps> = ({
  user,
  onLogout,
  onSwitchToBackoffice,
}) => {
  const [activeTab, setActiveTab] = useState<MobileTab>('beranda');
  const [dashboard, setDashboard] = useState<EssDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const refreshDashboard = useCallback(async () => {
    try {
      setError(null);
      const data = await apiFetch<EssDashboardDTO>('/api/ess/dashboard');
      setDashboard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data karyawan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const initials = (dashboard?.employee.fullName || user.name)
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  return (
    <PhoneFrame
      topActionLabel="Ke Backoffice (Lanskap)"
      onTopAction={onSwitchToBackoffice}
    >
      {/* Compact Portrait Top Bar (52px) */}
      <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
            {initials || 'N'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {dashboard?.schedule.companyName || 'NusaHR'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('profil')}
          className="flex min-h-[40px] items-center gap-2 rounded-xl px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <span className="max-w-[140px] truncate">
            {dashboard?.employee.fullName || user.name}
          </span>
        </button>
      </header>

      {toast && (
        <div className="fixed top-14 left-1/2 z-50 flex w-[90%] max-w-[340px] -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Scrollable Portrait Screen Content */}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-20 md:pb-5">
        {loading && !dashboard ? (
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-3xl bg-slate-200" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        ) : error && !dashboard ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <p className="font-semibold">Gagal memuat portal karyawan</p>
            <p className="mt-1 text-xs">{error}</p>
            <button
              type="button"
              onClick={refreshDashboard}
              className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : dashboard ? (
          <>
            {activeTab === 'beranda' && (
              <MobileHome dashboard={dashboard} onNavigate={setActiveTab} />
            )}
            {activeTab === 'presensi' && (
              <MobileAttendance
                dashboard={dashboard}
                onUpdated={refreshDashboard}
                onNotify={notify}
              />
            )}
            {activeTab === 'cuti' && (
              <MobileLeaves onUpdated={refreshDashboard} onNotify={notify} />
            )}
            {activeTab === 'laporan' && <MobileReports dashboard={dashboard} />}
            {activeTab === 'profil' && (
              <MobileProfile dashboard={dashboard} onLogout={onLogout} onNotify={notify} />
            )}
          </>
        ) : null}
      </main>

      {/* Portrait Bottom Navigation (Always visible inside phone screen) */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="fixed bottom-0 left-0 right-0 z-40 shrink-0 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:static"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 px-1 transition ${
                  active ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                <span className={`text-[10px] tracking-tight ${active ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </PhoneFrame>
  );
};
