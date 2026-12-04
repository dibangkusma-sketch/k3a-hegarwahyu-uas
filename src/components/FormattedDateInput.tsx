import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';
import { formatDateDDMMMYYYY } from '../lib/date.ts';

interface FormattedDateInputProps {
  value: string; // YYYY-MM-DD
  onChange: (newYmd: string) => void;
  min?: string;
  max?: string;
  label?: string;
  id?: string;
  className?: string;
}

/**
 * Displays date strictly in DD-MMM-YYYY format while binding an underlying native calendar picker.
 */
export const FormattedDateInput: React.FC<FormattedDateInputProps> = ({
  value,
  onChange,
  min,
  max,
  label,
  id,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch {
        el.focus();
      }
    } else {
      el.focus();
    }
  };

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-600">
          {label}
        </label>
      )}
      <div
        onClick={openPicker}
        className="relative flex min-h-[42px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 transition hover:border-emerald-400 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-100"
      >
        <span className="font-mono-tabular font-medium text-slate-900">
          {value ? formatDateDDMMMYYYY(value) : 'Pilih Tanggal'}
        </span>
        <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          ref={inputRef}
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label={label || 'Pilih tanggal'}
        />
      </div>
    </div>
  );
};
