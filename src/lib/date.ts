const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/**
 * Global Date Format Rule: DD-MMM-YYYY (e.g. 03-Des-2026)
 */
export function formatDateDDMMMYYYY(input: string | Date | null | undefined): string {
  if (!input) return '-';

  if (typeof input === 'string') {
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
    if (ymdMatch) {
      const year = Number(ymdMatch[1]);
      const monthIdx = Number(ymdMatch[2]) - 1;
      const day = ymdMatch[3];
      const monthLabel = MONTHS_ID[monthIdx] ?? 'Jan';
      return `${day}-${monthLabel}-${year}`;
    }
  }

  const dateObj = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dateObj.getTime())) return '-';

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(dateObj);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const monthIdx = Number(parts.find((p) => p.type === 'month')?.value ?? '1') - 1;
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${day}-${MONTHS_ID[monthIdx] ?? 'Jan'}-${year}`;
}

export function formatDayAndDateDDMMMYYYY(input: string | Date | null | undefined): string {
  if (!input) return '-';
  let dateObj: Date;
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    dateObj = new Date(`${input.trim()}T12:00:00+07:00`);
  } else {
    dateObj = input instanceof Date ? input : new Date(input);
  }
  if (Number.isNaN(dateObj.getTime())) return '-';
  const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  });
  const shortDay = weekdayFormatter.format(dateObj);
  const map: Record<string, string> = {
    Sun: DAYS_ID[0],
    Mon: DAYS_ID[1],
    Tue: DAYS_ID[2],
    Wed: DAYS_ID[3],
    Thu: DAYS_ID[4],
    Fri: DAYS_ID[5],
    Sat: DAYS_ID[6],
  };
  return `${map[shortDay] ?? shortDay}, ${formatDateDDMMMYYYY(dateObj)}`;
}

export function formatTimeHHMM(input: string | Date | null | undefined): string {
  if (!input) return '--:--';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '--:--';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatMonthYearMMMYYYY(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const idx = Number(match[2]) - 1;
  return `${MONTHS_ID[idx] ?? 'Jan'} ${match[1]}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function getJakartaDateString(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date); // YYYY-MM-DD
}

export function getJakartaMonthString(date = new Date()): string {
  return getJakartaDateString(date).slice(0, 7); // YYYY-MM
}

export function getMonthStartEnd(monthKey: string): { startDate: string; endDate: string } {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${yStr}-${mStr}-01`,
    endDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function calculateDaysInclusive(startYmd: string, endYmd: string): number {
  const start = new Date(`${startYmd}T00:00:00Z`);
  const end = new Date(`${endYmd}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff + 1 : 0;
}
