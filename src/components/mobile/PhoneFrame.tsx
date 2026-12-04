import React from 'react';
import { Monitor, Smartphone } from 'lucide-react';

interface PhoneFrameProps {
  children: React.ReactNode;
  topActionLabel?: string;
  onTopAction?: () => void;
}

/**
 * Renders full-screen on actual mobile phones (< md),
 * and a refined portrait smartphone frame (396x784) on desktop/laptop screens (md+).
 */
export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  children,
  topActionLabel,
  onTopAction,
}) => {
  return (
    <div className="min-h-screen w-full bg-slate-50 md:bg-slate-100 md:flex md:flex-col md:items-center md:justify-center md:px-4 md:py-5">
      {/* Desktop Portrait Viewport Switcher Header */}
      <div className="hidden md:flex w-[396px] items-center justify-between gap-3 mb-2.5 px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
          <span>Mobile App Karyawan (Potret)</span>
        </div>
        {topActionLabel && onTopAction && (
          <button
            type="button"
            onClick={onTopAction}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900"
          >
            <Monitor className="h-3.5 w-3.5 text-slate-500" />
            <span>{topActionLabel}</span>
          </button>
        )}
      </div>

      {/* Portrait Smartphone Container */}
      <div className="min-h-screen w-full flex flex-col bg-slate-50 md:min-h-0 md:w-[396px] md:h-[784px] md:max-h-[calc(100vh-76px)] md:rounded-[44px] md:border-[10px] md:border-slate-900 md:shadow-2xl md:overflow-hidden">
        {/* Subtle Phone Top Earpiece / Notch Bar (Desktop Frame Only) */}
        <div className="hidden md:flex h-6 shrink-0 items-center justify-center bg-white border-b border-slate-100">
          <div className="h-1.5 w-16 rounded-full bg-slate-200" />
        </div>

        {/* Scoped Viewport Container (transform-gpu traps fixed modals/sheets inside phone screen on desktop) */}
        <div className="relative flex flex-1 flex-col overflow-hidden md:transform-gpu">
          {children}
        </div>
      </div>
    </div>
  );
};
