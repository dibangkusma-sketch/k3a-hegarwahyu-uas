/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './lib/api.ts';
import { AuthUser } from './types/hrm.ts';
import { AuthGateway } from './components/AuthGateway.tsx';
import { BackofficeShell } from './components/backoffice/BackofficeShell.tsx';
import { MobileShell } from './components/mobile/MobileShell.tsx';
import { OfflineIndicator } from './components/PWAComponents.tsx';

export default function App() {
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [companyName, setCompanyName] = useState('NusaHR Enterprise');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [preferredMode, setPreferredMode] = useState<'employee' | 'backoffice'>('employee');

  const loadGatewayStatus = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const status = await apiFetch<{ hasAdmin: boolean; companyName: string }>('/api/auth/status');
      setHasAdmin(status.hasAdmin);
      if (status.companyName) setCompanyName(status.companyName);
    } catch (err) {
      setBootError(
        err instanceof Error ? err.message : 'Gagal menghubungi server database NusaHR.',
      );
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGatewayStatus();
  }, [loadGatewayStatus]);

  const handleAuthenticated = (token: string, authedUser: AuthUser) => {
    setAuthToken(token);
    setUser(authedUser);
  };

  const handleLogoutTo = (mode: 'employee' | 'backoffice') => {
    setAuthToken(null);
    setUser(null);
    setPreferredMode(mode);
    loadGatewayStatus();
  };

  if (bootLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-lg font-bold text-white">
            N
          </div>
          <p className="mt-3 text-sm font-medium text-slate-600">Menghubungkan ke sistem NusaHR...</p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-base font-bold text-slate-900">Koneksi Server Bermasalah</h1>
          <p className="mt-2 text-sm text-slate-600">{bootError}</p>
          <button
            type="button"
            onClick={loadGatewayStatus}
            className="mt-4 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <OfflineIndicator />
      {!user ? (
        <AuthGateway
          defaultMode={preferredMode}
          hasAdmin={hasAdmin}
          companyName={companyName}
          onAuthenticated={handleAuthenticated}
          onAdminBootstrapped={() => setHasAdmin(true)}
        />
      ) : user.role === 'admin' ? (
        <BackofficeShell
          user={user}
          companyName={companyName}
          onCompanyNameChange={setCompanyName}
          onLogout={() => handleLogoutTo('backoffice')}
          onSwitchToEmployee={() => handleLogoutTo('employee')}
        />
      ) : (
        <MobileShell
          user={user}
          onLogout={() => handleLogoutTo('employee')}
          onSwitchToBackoffice={() => handleLogoutTo('backoffice')}
        />
      )}
    </>
  );
}
