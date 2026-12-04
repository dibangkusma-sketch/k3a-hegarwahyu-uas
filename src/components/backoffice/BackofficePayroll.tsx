import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Printer, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  formatDateDDMMMYYYY,
  formatMonthYearMMMYYYY,
  formatRupiah,
  getJakartaMonthString,
  getMonthStartEnd,
} from '../../lib/date.ts';
import { PayrollItemDTO, PayrollRunDTO } from '../../types/hrm.ts';
import { FormattedDateInput } from '../FormattedDateInput.tsx';

interface BackofficePayrollProps {
  companyName: string;
  onNotify: (msg: string) => void;
}

export const BackofficePayroll: React.FC<BackofficePayrollProps> = ({ companyName, onNotify }) => {
  const monthKey = getJakartaMonthString();
  const defRange = getMonthStartEnd(monthKey);

  const [startDate, setStartDate] = useState(defRange.startDate);
  const [endDate, setEndDate] = useState(defRange.endDate);
  const [periodLabel, setPeriodLabel] = useState(`Payroll ${formatMonthYearMMMYYYY(monthKey)}`);
  const [previewItems, setPreviewItems] = useState<PayrollItemDTO[]>([]);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [savingRun, setSavingRun] = useState(false);

  const [runs, setRuns] = useState<PayrollRunDTO[]>([]);
  const [slipModal, setSlipModal] = useState<{
    runLabel: string;
    startDate: string;
    endDate: string;
    item: PayrollItemDTO;
  } | null>(null);

  const loadPreview = async () => {
    setLoadingPreview(true);
    try {
      const qs = new URLSearchParams({ startDate, endDate });
      const res = await apiFetch<{
        items: PayrollItemDTO[];
        totalAmount: number;
      }>(`/api/admin/payroll/preview?${qs}`);
      setPreviewItems(res.items);
      setPreviewTotal(res.totalAmount);
    } finally {
      setLoadingPreview(false);
    }
  };

  const loadRuns = async () => {
    const res = await apiFetch<{ runs: PayrollRunDTO[] }>('/api/admin/payroll/runs');
    setRuns(res.runs);
  };

  useEffect(() => {
    loadPreview();
    loadRuns();
  }, [startDate, endDate]);

  const handleSaveRun = async (finalize: boolean) => {
    setSavingRun(true);
    try {
      await apiFetch('/api/admin/payroll/runs', {
        method: 'POST',
        body: JSON.stringify({ periodLabel, startDate, endDate, finalize }),
      });
      onNotify(
        finalize
          ? `Payroll "${periodLabel}" berhasil difinalisasi dan slip gaji diterbitkan ke ESS.`
          : `Draft payroll "${periodLabel}" berhasil disimpan.`,
      );
      await loadRuns();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan payroll.');
    } finally {
      setSavingRun(false);
    }
  };

  const handleFinalizeExisting = async (run: PayrollRunDTO) => {
    try {
      await apiFetch(`/api/admin/payroll/runs/${run.id}/finalize`, { method: 'PATCH' });
      onNotify(`Payroll "${run.periodLabel}" resmi difinalisasi.`);
      await loadRuns();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memfinalisasi payroll.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Payroll Harian Karyawan</h2>
        <p className="mt-1 text-sm text-slate-600">
          Perhitungan berbasis kehadiran aktual: setiap hari tercatat masuk dihitung sebesar tarif
          harian karyawan dikurangi potongan keterlambatan opsional.
        </p>
      </div>

      {/* Period Builder */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Nama Periode Payroll
            </label>
            <input
              type="text"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-emerald-600"
            />
          </div>
          <FormattedDateInput label="Dari Tanggal" value={startDate} onChange={setStartDate} />
          <FormattedDateInput label="Sampai Tanggal" value={endDate} onChange={setEndDate} />
          <div className="flex flex-col justify-end">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2">
              <p className="text-[11px] font-medium text-emerald-800">Total Estimasi Bersih</p>
              <p className="text-lg font-bold font-mono-tabular text-emerald-900">
                {formatRupiah(previewTotal)}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Karyawan</th>
                <th className="px-4 py-3 font-medium">Jabatan</th>
                <th className="px-4 py-3 font-medium text-right">Tarif / Hari</th>
                <th className="px-4 py-3 font-medium text-right">Hadir</th>
                <th className="px-4 py-3 font-medium text-right">Telat</th>
                <th className="px-4 py-3 font-medium text-right">Gaji Kotor</th>
                <th className="px-4 py-3 font-medium text-right">Potongan</th>
                <th className="px-4 py-3 font-medium text-right">Gaji Bersih</th>
                <th className="px-4 py-3 font-medium text-right">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingPreview ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                    Menghitung payroll harian dari catatan presensi...
                  </td>
                </tr>
              ) : previewItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                    Belum ada karyawan aktif terdaftar.
                  </td>
                </tr>
              ) : (
                previewItems.map((item) => (
                  <tr key={item.employeeId} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.employeeName}</p>
                      <p className="text-xs font-mono-tabular text-slate-500">{item.employeeCode}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.positionTitle}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular">
                      {formatRupiah(item.dailyRate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold">
                      {item.daysPresent} hr
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-amber-700">
                      {item.lateCount}x
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular">
                      {formatRupiah(item.grossPay)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-red-600">
                      -{formatRupiah(item.totalDeduction)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-bold text-emerald-700">
                      {formatRupiah(item.netPay)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setSlipModal({
                            runLabel: periodLabel,
                            startDate,
                            endDate,
                            item,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Slip</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={savingRun || previewItems.length === 0}
            onClick={() => handleSaveRun(false)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Simpan Draft
          </button>
          <button
            type="button"
            disabled={savingRun || previewItems.length === 0}
            onClick={() => handleSaveRun(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Finalisasi &amp; Terbitkan Slip Gaji</span>
          </button>
        </div>
      </section>

      {/* Saved Payroll History */}
      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">Riwayat Periode Payroll</h3>
          <p className="text-xs text-slate-500">
            Periode yang sudah difinalisasi langsung tampil di tab Laporan / Slip Gaji karyawan.
          </p>
        </div>
        {runs.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Belum ada periode payroll yang disimpan.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {runs.map((run) => (
              <div
                key={run.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">{run.periodLabel}</p>
                  <p className="mt-0.5 text-xs font-mono-tabular text-slate-500">
                    {formatDateDDMMMYYYY(run.startDate)} – {formatDateDDMMMYYYY(run.endDate)} ·{' '}
                    {run.items.length} karyawan
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-mono-tabular font-bold text-slate-900">
                      {formatRupiah(run.totalAmount)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        run.status === 'finalized' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {run.status === 'finalized'
                        ? `Final (${formatDateDDMMMYYYY(run.finalizedAt)})`
                        : 'Draft'}
                    </p>
                  </div>
                  {run.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => handleFinalizeExisting(run)}
                      className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Finalisasi
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Slip Gaji Detail Modal */}
      {slipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  {companyName}
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">Slip Gaji Harian</h3>
                <p className="text-xs font-mono-tabular text-slate-500">
                  {slipModal.runLabel} · {formatDateDDMMMYYYY(slipModal.startDate)} –{' '}
                  {formatDateDDMMMYYYY(slipModal.endDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlipModal(null)}
                className="no-print rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Karyawan</span>
                <span className="font-semibold text-slate-900">{slipModal.item.employeeName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NIP / Jabatan</span>
                <span className="text-slate-800">
                  {slipModal.item.employeeCode} · {slipModal.item.positionTitle}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-b border-slate-100 py-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Gaji Harian ({slipModal.item.daysPresent} hari ×{' '}
                  {formatRupiah(slipModal.item.dailyRate)})
                </span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {formatRupiah(slipModal.item.grossPay)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Potongan Keterlambatan ({slipModal.item.lateCount} kejadian)
                </span>
                <span className="font-mono-tabular font-semibold text-red-600">
                  -{formatRupiah(slipModal.item.totalDeduction)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Total Gaji Diterima</span>
              <span className="text-xl font-bold font-mono-tabular text-emerald-700">
                {formatRupiah(slipModal.item.netPay)}
              </span>
            </div>

            <div className="no-print mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak Slip</span>
              </button>
              <button
                type="button"
                onClick={() => setSlipModal(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
