import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Smartphone,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AuthUser } from '../../types/hrm.ts';
import { formatDateDDMMMYYYY, getJakartaDateString } from '../../lib/date.ts';
import { BackofficeOverview } from './BackofficeOverview.tsx';
import { BackofficeEmployees } from './BackofficeEmployees.tsx';
import { BackofficeSchedule } from './BackofficeSchedule.tsx';
import { BackofficeAttendanceLeaves } from './BackofficeAttendanceLeaves.tsx';
import { BackofficePayroll } from './BackofficePayroll.tsx';

export type BackofficeSection =
  | 'overview'
  | 'employees'
  | 'schedule'
  | 'attendance_leaves'
  | 'payroll';

interface BackofficeShellProps {
  user: AuthUser;
  companyName: string;
  onCompanyNameChange: (name: string) => void;
  onLogout: () => void;
  onSwitchToEmployee: () => void;
}

const NAV_ITEMS: { id: BackofficeSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'employees', label: 'Karyawan & Jabatan', icon: Users },
  { id: 'schedule', label: 'Hari & Jam Kerja', icon: CalendarClock },
  { id: 'attendance_leaves', label: 'Kehadiran & Cuti', icon: ClipboardCheck },
  { id: 'payroll', label: 'Payroll Harian', icon: Wallet },
];

export const BackofficeShell: React.FC<BackofficeShellProps> = ({
  user,
  companyName,
  onCompanyNameChange,
  onLogout,
  onSwitchToEmployee,
}) => {
  const [section, setSection] = useState<BackofficeSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3500);
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Landscape Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white md:shrink-0">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white">
            N
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{companyName}</p>
            <p className="truncate text-xs text-slate-500">Backoffice (Lanskap)</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Menu Backoffice">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2">
          <div className="mb-2">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSwitchToEmployee}
            className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Buka App Karyawan (Potret)</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar Backoffice</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (only on narrow screens < md) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-bold text-slate-900">{companyName}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 space-y-2">
              <button
                type="button"
                onClick={onSwitchToEmployee}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
              >
                <Smartphone className="h-4 w-4" />
                <span>App Karyawan</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">Backoffice</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="truncate font-semibold text-slate-900">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 shrink-0">
            <span className="hidden sm:inline font-mono-tabular">
              Hari Ini: {formatDateDDMMMYYYY(getJakartaDateString())}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-lg">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {section === 'overview' && (
            <BackofficeOverview onNavigate={(target) => setSection(target)} />
          )}
          {section === 'employees' && <BackofficeEmployees onNotify={notify} />}
          {section === 'schedule' && (
            <BackofficeSchedule
              onNotify={notify}
              onCompanyNameUpdated={(name) => onCompanyNameChange(name)}
            />
          )}
          {section === 'attendance_leaves' && <BackofficeAttendanceLeaves onNotify={notify} />}
          {section === 'payroll' && (
            <BackofficePayroll companyName={companyName} onNotify={notify} />
          )}
        </main>
      </div>
    </div>
  );
};
