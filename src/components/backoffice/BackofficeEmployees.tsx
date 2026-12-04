import React, { useEffect, useState } from 'react';
import { Edit3, KeyRound, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { formatDateDDMMMYYYY, formatRupiah, getJakartaDateString } from '../../lib/date.ts';
import { EmployeeDTO, PositionDTO } from '../../types/hrm.ts';
import { FormattedDateInput } from '../FormattedDateInput.tsx';

interface BackofficeEmployeesProps {
  onNotify: (msg: string) => void;
}

export const BackofficeEmployees: React.FC<BackofficeEmployeesProps> = ({ onNotify }) => {
  const [subTab, setSubTab] = useState<'employees' | 'positions'>('employees');
  const [employees, setEmployees] = useState<EmployeeDTO[]>([]);
  const [positions, setPositions] = useState<PositionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Employee Modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeeDTO | null>(null);
  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    password: '',
    positionId: 0,
    dailyRateOverride: '',
    phone: '',
    address: '',
    joinDate: getJakartaDateString(),
    status: 'active' as 'active' | 'inactive',
    bankName: '',
    bankAccount: '',
  });
  const [empSaving, setEmpSaving] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  // Quick Reset Password Modal
  const [resetTarget, setResetTarget] = useState<EmployeeDTO | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  // Position Modal
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<PositionDTO | null>(null);
  const [posForm, setPosForm] = useState({
    title: '',
    department: '',
    dailyRate: '150000',
    lateDeductionPerIncident: '25000',
  });
  const [posSaving, setPosSaving] = useState(false);
  const [posError, setPosError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [empRes, posRes] = await Promise.all([
        apiFetch<{ employees: EmployeeDTO[] }>('/api/admin/employees'),
        apiFetch<{ positions: PositionDTO[] }>('/api/admin/positions'),
      ]);
      setEmployees(empRes.employees);
      setPositions(posRes.positions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpError(null);
    const nextCode = `EMP-${String(employees.length + 1).padStart(3, '0')}`;
    setEmpForm({
      employeeCode: nextCode,
      fullName: '',
      email: '',
      password: '',
      positionId: positions[0]?.id ?? 0,
      dailyRateOverride: '',
      phone: '',
      address: '',
      joinDate: getJakartaDateString(),
      status: 'active',
      bankName: '',
      bankAccount: '',
    });
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp: EmployeeDTO) => {
    setEditingEmp(emp);
    setEmpError(null);
    setEmpForm({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      password: '',
      positionId: emp.positionId,
      dailyRateOverride: emp.dailyRateOverride !== null ? String(emp.dailyRateOverride) : '',
      phone: emp.phone,
      address: emp.address,
      joinDate: emp.joinDate,
      status: emp.status,
      bankName: emp.bankName,
      bankAccount: emp.bankAccount,
    });
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpSaving(true);
    setEmpError(null);
    try {
      if (editingEmp) {
        await apiFetch(`/api/admin/employees/${editingEmp.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...empForm,
            dailyRateOverride: empForm.dailyRateOverride ? Number(empForm.dailyRateOverride) : null,
          }),
        });
        onNotify(`Data & akun ESS ${empForm.fullName} diperbarui.`);
      } else {
        await apiFetch('/api/admin/employees', {
          method: 'POST',
          body: JSON.stringify({
            ...empForm,
            dailyRateOverride: empForm.dailyRateOverride ? Number(empForm.dailyRateOverride) : null,
          }),
        });
        onNotify(`Karyawan ${empForm.fullName} & akun login ESS berhasil dibuat.`);
      }
      setEmpModalOpen(false);
      await loadAll();
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'Gagal menyimpan data karyawan.');
    } finally {
      setEmpSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetSaving(true);
    try {
      await apiFetch(`/api/admin/employees/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetPasswordVal }),
      });
      onNotify(`Password login ESS untuk ${resetTarget.fullName} telah diperbarui.`);
      setResetTarget(null);
      setResetPasswordVal('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mereset password.');
    } finally {
      setResetSaving(false);
    }
  };

  const openCreatePosition = () => {
    setEditingPos(null);
    setPosError(null);
    setPosForm({
      title: '',
      department: '',
      dailyRate: '150000',
      lateDeductionPerIncident: '25000',
    });
    setPosModalOpen(true);
  };

  const openEditPosition = (pos: PositionDTO) => {
    setEditingPos(pos);
    setPosError(null);
    setPosForm({
      title: pos.title,
      department: pos.department,
      dailyRate: String(pos.dailyRate),
      lateDeductionPerIncident: String(pos.lateDeductionPerIncident),
    });
    setPosModalOpen(true);
  };

  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosSaving(true);
    setPosError(null);
    try {
      const payload = {
        title: posForm.title,
        department: posForm.department,
        dailyRate: Number(posForm.dailyRate),
        lateDeductionPerIncident: Number(posForm.lateDeductionPerIncident || 0),
      };
      if (editingPos) {
        await apiFetch(`/api/admin/positions/${editingPos.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify(`Jabatan ${posForm.title} diperbarui.`);
      } else {
        await apiFetch('/api/admin/positions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify(`Jabatan ${posForm.title} ditambahkan.`);
      }
      setPosModalOpen(false);
      await loadAll();
    } catch (err) {
      setPosError(err instanceof Error ? err.message : 'Gagal menyimpan jabatan.');
    } finally {
      setPosSaving(false);
    }
  };

  const handleDeletePosition = async (pos: PositionDTO) => {
    try {
      await apiFetch(`/api/admin/positions/${pos.id}`, { method: 'DELETE' });
      onNotify(`Jabatan ${pos.title} dihapus.`);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Jabatan masih terpakai oleh karyawan.');
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const matchStatus = statusFilter === 'all' || e.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      e.positionTitle.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Data Karyawan, Jabatan &amp; Akun ESS</h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola biodata karyawan, tarif gaji harian per jabatan, serta email &amp; password login
            Mobile App PWA.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('employees')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'employees' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Karyawan &amp; Login ESS
          </button>
          <button
            type="button"
            onClick={() => setSubTab('positions')}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              subTab === 'positions' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Master Jabatan
          </button>
        </div>
      </div>

      {subTab === 'employees' ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NIP, atau email ESS..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(['all', 'active', 'inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {st === 'all' ? 'Semua' : st === 'active' ? 'Aktif' : 'Nonaktif'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateEmployee}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Karyawan</span>
            </button>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-slate-500">Memuat data karyawan...</div>
          ) : filteredEmployees.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">Belum ada data karyawan</p>
              <p className="mt-1 text-xs text-slate-500">
                Tambahkan karyawan beserta email &amp; password agar mereka dapat login di Mobile PWA.
              </p>
              <button
                type="button"
                onClick={openCreateEmployee}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                <span>Daftarkan Karyawan Pertama</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Karyawan &amp; Email Login ESS</th>
                    <th className="px-4 py-3 font-medium">Jabatan</th>
                    <th className="px-4 py-3 font-medium">Tarif Harian</th>
                    <th className="px-4 py-3 font-medium">Tgl Bergabung</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {emp.fullName}{' '}
                          <span className="font-mono-tabular text-xs font-normal text-slate-500">
                            ({emp.employeeCode})
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">{emp.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-slate-800">{emp.positionTitle}</p>
                        <p className="text-xs text-slate-500">{emp.department}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular font-semibold text-slate-900">
                        {formatRupiah(emp.effectiveDailyRate)}/hari
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-600">
                        {formatDateDDMMMYYYY(emp.joinDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-xs font-semibold ${
                            emp.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {emp.status === 'active' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(emp);
                              setResetPasswordVal('');
                            }}
                            title="Reset Password ESS"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Password</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEmployee(emp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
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
            <p className="text-sm text-slate-600">
              Tarif gaji harian default dan potongan keterlambatan per jabatan.
            </p>
            <button
              type="button"
              onClick={openCreatePosition}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Jabatan</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Nama Jabatan</th>
                  <th className="px-4 py-3 font-medium">Departemen</th>
                  <th className="px-4 py-3 font-medium">Tarif Harian</th>
                  <th className="px-4 py-3 font-medium">Potongan Telat / Kejadian</th>
                  <th className="px-5 py-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {positions.map((pos) => (
                  <tr key={pos.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{pos.title}</td>
                    <td className="px-4 py-3.5 text-slate-600">{pos.department}</td>
                    <td className="px-4 py-3.5 font-mono-tabular font-semibold text-emerald-700">
                      {formatRupiah(pos.dailyRate)}/hari
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-slate-700">
                      {formatRupiah(pos.lateDeductionPerIncident)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditPosition(pos)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePosition(pos)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          aria-label={`Hapus ${pos.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Tambah / Edit Karyawan + Pengaturan Akun ESS */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingEmp ? `Edit Karyawan: ${editingEmp.fullName}` : 'Tambah Karyawan & Akun ESS'}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {empError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {empError}
              </div>
            )}

            <form onSubmit={handleSaveEmployee} className="mt-5 space-y-5">
              {/* Pengaturan Login ESS */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                  Pengaturan Login Karyawan (Mobile PWA / ESS)
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Email Login ESS *
                    </label>
                    <input
                      type="email"
                      required
                      value={empForm.email}
                      onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                      placeholder="budi@perusahaan.co.id"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      {editingEmp ? 'Password Baru (kosongkan jika tetap)' : 'Password Login ESS *'}
                    </label>
                    <input
                      type="password"
                      required={!editingEmp}
                      minLength={editingEmp ? 0 : 6}
                      value={empForm.password}
                      onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">NIP / Kode *</label>
                  <input
                    type="text"
                    required
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-tabular outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Jabatan *</label>
                  <select
                    value={empForm.positionId}
                    onChange={(e) => setEmpForm({ ...empForm, positionId: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({formatRupiah(p.dailyRate)}/hari)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Override Tarif Harian (Opsional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={empForm.dailyRateOverride}
                    onChange={(e) => setEmpForm({ ...empForm, dailyRateOverride: e.target.value })}
                    placeholder="Ikuti tarif jabatan"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-tabular outline-none focus:border-emerald-600"
                  />
                </div>
                <FormattedDateInput
                  label="Tanggal Bergabung (DD-MMM-YYYY)"
                  value={empForm.joinDate}
                  onChange={(val) => setEmpForm({ ...empForm, joinDate: val })}
                />
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Status Akun</label>
                  <select
                    value={empForm.status}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="active">Aktif (Bisa Login &amp; Presensi)</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">No. Telepon</label>
                  <input
                    type="text"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    placeholder="0812..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Bank &amp; No. Rekening
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={empForm.bankName}
                      onChange={(e) => setEmpForm({ ...empForm, bankName: e.target.value })}
                      placeholder="BCA"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                    <input
                      type="text"
                      value={empForm.bankAccount}
                      onChange={(e) => setEmpForm({ ...empForm, bankAccount: e.target.value })}
                      placeholder="1234567890"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-tabular outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Alamat</label>
                <input
                  type="text"
                  value={empForm.address}
                  onChange={(e) => setEmpForm({ ...empForm, address: e.target.value })}
                  placeholder="Alamat domisili karyawan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={empSaving}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {empSaving ? 'Menyimpan...' : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Password ESS */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Atur Ulang Password Login ESS</h3>
            <p className="mt-1 text-xs text-slate-500">
              Karyawan: <strong>{resetTarget.fullName}</strong> ({resetTarget.email})
            </p>
            <form onSubmit={handleResetPassword} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password Baru *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetSaving}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {resetSaving ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Jabatan */}
      {posModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {editingPos ? 'Edit Jabatan' : 'Tambah Jabatan Baru'}
            </h3>
            {posError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {posError}
              </div>
            )}
            <form onSubmit={handleSavePosition} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nama Jabatan *</label>
                <input
                  type="text"
                  required
                  value={posForm.title}
                  onChange={(e) => setPosForm({ ...posForm, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Departemen *</label>
                <input
                  type="text"
                  required
                  value={posForm.department}
                  onChange={(e) => setPosForm({ ...posForm, department: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Tarif Gaji Harian (Rp / hari) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={posForm.dailyRate}
                  onChange={(e) => setPosForm({ ...posForm, dailyRate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-tabular outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Potongan Keterlambatan (Rp / kejadian)
                </label>
                <input
                  type="number"
                  min={0}
                  value={posForm.lateDeductionPerIncident}
                  onChange={(e) =>
                    setPosForm({ ...posForm, lateDeductionPerIncident: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono-tabular outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={posSaving}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {posSaving ? 'Menyimpan...' : 'Simpan Jabatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
