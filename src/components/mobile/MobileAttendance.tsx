import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import {
  formatDateDDMMMYYYY,
  formatDayAndDateDDMMMYYYY,
  formatRupiah,
  formatTimeHHMM,
} from '../../lib/date.ts';
import { EssDashboardDTO } from '../../types/hrm.ts';

interface MobileAttendanceProps {
  dashboard: EssDashboardDTO;
  onUpdated: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const MobileAttendance: React.FC<MobileAttendanceProps> = ({
  dashboard,
  onUpdated,
  onNotify,
}) => {
  const { schedule, todayDate, todayAttendance } = dashboard;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [nowClock, setNowClock] = useState(() => new Date());
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [fallbackPhoto, setFallbackPhoto] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const needsAction = !todayAttendance || !todayAttendance.clockOutAt;
  const isClockOutMode = Boolean(todayAttendance && !todayAttendance.clockOutAt);

  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setFallbackPhoto(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Perangkat atau browser tidak mendukung akses kamera langsung.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Kamera tidak aktif. Gunakan tombol unggah foto selfie dari perangkat di bawah.',
      );
    }
  };

  useEffect(() => {
    if (needsAction) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [needsAction]);

  const captureFromVideoWithStamp = (): string | null => {
    const video = videoRef.current;
    if (!video || !cameraReady || video.videoWidth === 0) return null;

    const canvas = document.createElement('canvas');
    const size = 640;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const minSide = Math.min(vw, vh);
    const sx = (vw - minSide) / 2;
    const sy = (vh - minSide) / 2;

    ctx.save();
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, minSide, minSide, 0, 0, size, size);
    ctx.restore();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, size - 44, size, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 18px monospace';
    const stamp = `${formatDateDDMMMYYYY(new Date())} · ${formatTimeHHMM(new Date())} WIB`;
    ctx.fillText(stamp, 18, size - 16);

    return canvas.toDataURL('image/jpeg', 0.82);
  };

  const handleFallbackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 640;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(0, size - 44, size, 44);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 18px monospace';
        ctx.fillText(
          `${formatDateDDMMMYYYY(new Date())} · ${formatTimeHHMM(new Date())} WIB`,
          18,
          size - 16,
        );
        setFallbackPhoto(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitClockAction = async () => {
    setSubmitError(null);
    const photoDataUrl = cameraReady ? captureFromVideoWithStamp() : fallbackPhoto;

    if (!photoDataUrl) {
      setSubmitError('Silakan aktifkan kamera atau pilih foto selfie terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isClockOutMode
        ? '/api/ess/attendance/clock-out'
        : '/api/ess/attendance/clock-in';

      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ photoDataUrl, note }),
      });

      setNote('');
      setFallbackPhoto(null);
      stopCamera();
      await onUpdated();
      onNotify(
        isClockOutMode
          ? 'Clock-Out selfie berhasil dicatat.'
          : 'Clock-In selfie berhasil dicatat ke database.',
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim presensi.');
    } finally {
      setSubmitting(false);
    }
  };

  const liveClockStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(nowClock);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Presensi Selfie</h1>
          <p className="text-[11px] text-slate-500">
            {formatDayAndDateDDMMMYYYY(todayDate)} · {schedule.workStartTime}–{schedule.workEndTime}
          </p>
        </div>
        <p className="font-mono-tabular text-sm font-bold text-emerald-700">{liveClockStr} WIB</p>
      </div>

      {needsAction ? (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-slate-900">
              {cameraError ? (
                fallbackPhoto ? (
                  <img
                    src={fallbackPhoto}
                    alt="Pratinjau Selfie"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-5 text-center text-white">
                    <Camera className="h-9 w-9 text-slate-400" />
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{cameraError}</p>
                    <label className="mt-3.5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                      <Upload className="h-4 w-4" />
                      <span>Pilih Foto Selfie</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={handleFallbackFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                )
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
              )}

              {cameraReady && (
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-xl bg-slate-900/70 px-3 py-1.5 text-[11px] text-white backdrop-blur-xs">
                  <span className="font-mono-tabular">
                    {formatDateDDMMMYYYY(todayDate)} · {liveClockStr}
                  </span>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Muat Ulang</span>
                  </button>
                </div>
              )}
            </div>

            {cameraError && fallbackPhoto && (
              <div className="mt-2.5 flex items-center justify-between px-1">
                <span className="text-xs font-medium text-emerald-700">Foto selfie siap</span>
                <label className="cursor-pointer text-xs font-semibold text-slate-600 underline">
                  Ganti Foto
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={handleFallbackFile}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            {todayAttendance && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-800">
                  Clock-In Tercatat: {formatTimeHHMM(todayAttendance.clockInAt)} WIB
                </p>
                <p className="mt-0.5 text-slate-500">
                  {todayAttendance.isLate
                    ? `Terlambat ${todayAttendance.lateMinutes} menit`
                    : 'Tepat Waktu'}
                </p>
              </div>
            )}

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan singkat lokasi/tugas (opsional)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
            />

            {submitError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {submitError}
              </div>
            )}

            <button
              type="button"
              disabled={submitting || (!cameraReady && !fallbackPhoto)}
              onClick={handleSubmitClockAction}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Camera className="h-5 w-5" />
              <span>
                {submitting
                  ? 'Mengirim Selfie...'
                  : isClockOutMode
                    ? 'Ambil Selfie & Pulang (Clock-Out)'
                    : 'Ambil Selfie & Masuk (Clock-In)'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Presensi Hari Ini Selesai</h2>
              <p className="text-xs text-slate-500 font-mono-tabular">
                {formatDateDDMMMYYYY(todayAttendance.workDate)} ·{' '}
                <strong className="text-emerald-700">
                  {formatRupiah(
                    Math.max(
                      0,
                      todayAttendance.dailyRateSnapshot - todayAttendance.lateDeductionSnapshot,
                    ),
                  )}
                </strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600">Masuk</span>
                <span className="font-mono-tabular font-bold text-slate-900">
                  {formatTimeHHMM(todayAttendance.clockInAt)}
                </span>
              </div>
              <img
                src={todayAttendance.clockInPhoto}
                alt="Selfie Clock-In"
                referrerPolicy="no-referrer"
                className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
              />
            </div>

            <div className="rounded-xl border border-slate-200 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600">Pulang</span>
                <span className="font-mono-tabular font-bold text-slate-900">
                  {formatTimeHHMM(todayAttendance.clockOutAt)}
                </span>
              </div>
              {todayAttendance.clockOutPhoto && (
                <img
                  src={todayAttendance.clockOutPhoto}
                  alt="Selfie Clock-Out"
                  referrerPolicy="no-referrer"
                  className="mt-2 aspect-square w-full rounded-lg object-cover bg-slate-100"
                />
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
