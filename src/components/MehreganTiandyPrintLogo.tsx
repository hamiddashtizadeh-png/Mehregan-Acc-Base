import React, { useId } from 'react';

export interface MehreganTiandyPrintLogoProps {
  variant?: 'full' | 'emblem' | 'thermal';
  className?: string;
}

/**
 * Pure vector SVG emblem representing Mehregan (مهرگان) & Tiandy (تیاندی)
 * Zero external image dependencies — razor-sharp in browser preview, PDF export, A4/A5, and 80mm thermal printouts.
 */
export const MehreganTiandyPrintLogo: React.FC<MehreganTiandyPrintLogoProps> = ({
  variant = 'full',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const shieldGradId = `mgShield_${uid}`;
  const ringGradId = `mgRing_${uid}`;
  const lensGradId = `mgLens_${uid}`;

  if (variant === 'thermal') {
    return (
      <div className={`inline-flex flex-col items-center gap-1 select-none ${className}`}>
        <div className="flex items-center justify-center gap-2">
          <svg
            width="30"
            height="30"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="نشان مهرگان و تیاندی"
          >
            <path
              d="M32 4L54 12V30C54 44.5 44.2 55.8 32 60C19.8 55.8 10 44.5 10 30V12L32 4Z"
              fill="#0f172a"
              stroke="#0f172a"
              strokeWidth="2.5"
            />
            <circle cx="32" cy="30" r="14" stroke="#ffffff" strokeWidth="2.2" />
            <circle cx="32" cy="30" r="8" fill="#0f172a" stroke="#ffffff" strokeWidth="1.8" />
            <circle cx="32" cy="30" r="3" fill="#ffffff" />
            <circle cx="36" cy="26" r="1.5" fill="#ffffff" />
          </svg>
          <div className="text-right leading-tight">
            <div className="font-black text-xs text-slate-900 tracking-tight">مهرگان × تیاندی</div>
            <div className="font-mono font-extrabold text-[9px] text-slate-700 tracking-wider" dir="ltr">
              MEHREGAN · TIANDY
            </div>
          </div>
        </div>
      </div>
    );
  }

  const iconSvg = (
    <svg
      width={variant === 'emblem' ? '58' : '54'}
      height={variant === 'emblem' ? '58' : '54'}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-label="لوگوی مهرگان و تیاندی"
    >
      <defs>
        <linearGradient id={shieldGradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#064e3b" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id={ringGradId} x1="16" y1="14" x2="48" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <radialGradient id={lensGradId} cx="38%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="45%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0f172a" />
        </radialGradient>
      </defs>

      {/* Outer Architectural Security Shield */}
      <path
        d="M32 3.5L55 12.2V29.8C55 44.9 44.7 56.6 32 60.8C19.3 56.6 9 44.9 9 29.8V12.2L32 3.5Z"
        fill={`url(#${shieldGradId})`}
        stroke="#0f172a"
        strokeWidth="1.5"
      />

      {/* Inner Precision Frame */}
      <path
        d="M32 7.2L51.2 14.5V29.6C51.2 42.5 42.5 52.6 32 56.4C21.5 52.6 12.8 42.5 12.8 29.6V14.5L32 7.2Z"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1"
      />

      {/* Outer Optical Camera Aperture Ring */}
      <circle
        cx="32"
        cy="30"
        r="14.5"
        fill="#020617"
        fillOpacity="0.45"
        stroke={`url(#${ringGradId})`}
        strokeWidth="2.4"
      />

      {/* Precision Alignment Crosshairs */}
      <path
        d="M32 13V17.5M32 42.5V47M15 30H19.5M44.5 30H49"
        stroke="#7dd3fc"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Camera Iris & Lens Core */}
      <circle cx="32" cy="30" r="8.6" fill={`url(#${lensGradId})`} stroke="#e0f2fe" strokeWidth="1.2" />
      <circle cx="32" cy="30" r="3.6" fill="#020617" />
      <circle cx="32" cy="30" r="1.4" fill="#34d399" />

      {/* Optical Glass Reflection */}
      <circle cx="35.8" cy="26.2" r="2" fill="#ffffff" opacity="0.92" />
      <circle cx="28.6" cy="33.4" r="0.9" fill="#bae6fd" opacity="0.7" />
    </svg>
  );

  if (variant === 'emblem') {
    return (
      <div className={`inline-flex flex-col items-center gap-1 select-none shrink-0 ${className}`}>
        <div className="p-1.5 rounded-xl bg-slate-50 border border-slate-200/90 shadow-2xs">
          {iconSvg}
        </div>
        <div
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white border border-slate-700 font-mono text-[9px] font-black tracking-wider"
          dir="ltr"
        >
          <span className="text-sky-400">TIANDY</span>
          <span className="text-slate-500">×</span>
          <span className="text-emerald-400">MEHREGAN</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none shrink-0 ${className}`}>
      <div className="p-1 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
        {iconSvg}
      </div>
      <div className="text-right space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-black text-slate-900 tracking-tight">مهرگان</span>
          <span className="text-slate-300 font-bold">|</span>
          <span
            className="px-2 py-0.5 rounded-md bg-sky-950 text-sky-300 font-mono text-[10px] font-black tracking-wider border border-sky-800/70"
            dir="ltr"
          >
            Tiandy
          </span>
        </div>
        <div className="text-[10px] font-bold text-emerald-700">
          نمایندگی و سیستم‌های نظارت تصویری و امنیتی
        </div>
        <div className="text-[9px] font-mono font-bold text-slate-400 tracking-wider" dir="ltr">
          MEHREGAN SECURITY · TIANDY CCTV
        </div>
      </div>
    </div>
  );
};

/**
 * Generates self-contained inline HTML/SVG for `printHtmlContent` & `downloadInvoiceHtml`
 * string templates where React JSX is not directly rendered.
 */
export function getMehreganTiandyLogoHtml(options?: { compact?: boolean }): string {
  const compact = Boolean(options?.compact);

  if (compact) {
    return `
      <div style="display:inline-flex; align-items:center; justify-content:center; gap:8px; margin-bottom:4px;">
        <svg width="28" height="28" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M32 4L54 12V30C54 44.5 44.2 55.8 32 60C19.8 55.8 10 44.5 10 30V12L32 4Z" fill="#0f172a" stroke="#0f172a" stroke-width="2.5"/>
          <circle cx="32" cy="30" r="14" stroke="#ffffff" stroke-width="2.2"/>
          <circle cx="32" cy="30" r="8" fill="#0f172a" stroke="#ffffff" stroke-width="1.8"/>
          <circle cx="32" cy="30" r="3" fill="#ffffff"/>
          <circle cx="36" cy="26" r="1.5" fill="#ffffff"/>
        </svg>
        <div style="text-align:right; line-height:1.25;">
          <div style="font-weight:900; font-size:12px; color:#0f172a;">مهرگان × تیاندی</div>
          <div style="font-family:monospace; font-weight:800; font-size:9px; color:#334155; direction:ltr;">MEHREGAN · TIANDY</div>
        </div>
      </div>
    `;
  }

  return `
    <div style="display:inline-flex; align-items:center; gap:10px; flex-shrink:0;">
      <div style="padding:4px; border-radius:10px; background:#f8fafc; border:1px solid #cbd5e1; display:inline-flex;">
        <svg width="46" height="46" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="mgPrintShield" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="55%" stop-color="#064e3b"/>
              <stop offset="100%" stop-color="#0369a1"/>
            </linearGradient>
            <linearGradient id="mgPrintRing" x1="16" y1="14" x2="48" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#34d399"/>
              <stop offset="50%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#2563eb"/>
            </linearGradient>
          </defs>
          <path d="M32 3.5L55 12.2V29.8C55 44.9 44.7 56.6 32 60.8C19.3 56.6 9 44.9 9 29.8V12.2L32 3.5Z" fill="url(#mgPrintShield)" stroke="#0f172a" stroke-width="1.5"/>
          <path d="M32 7.2L51.2 14.5V29.6C51.2 42.5 42.5 52.6 32 56.4C21.5 52.6 12.8 42.5 12.8 29.6V14.5L32 7.2Z" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
          <circle cx="32" cy="30" r="14.5" fill="#020617" fill-opacity="0.45" stroke="url(#mgPrintRing)" stroke-width="2.4"/>
          <path d="M32 13V17.5M32 42.5V47M15 30H19.5M44.5 30H49" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="32" cy="30" r="8.6" fill="#0284c7" stroke="#e0f2fe" stroke-width="1.2"/>
          <circle cx="32" cy="30" r="3.6" fill="#020617"/>
          <circle cx="32" cy="30" r="1.4" fill="#34d399"/>
          <circle cx="35.8" cy="26.2" r="2" fill="#ffffff"/>
        </svg>
      </div>
      <div style="display:inline-flex; flex-direction:column; gap:2px; text-align:right;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="font-size:13px; font-weight:900; color:#0f172a;">مهرگان</span>
          <span style="color:#cbd5e1;">|</span>
          <span style="background:#082f49; color:#7dd3fc; font-family:monospace; font-size:10px; font-weight:900; padding:1px 6px; border-radius:4px; border:1px solid #0369a1; direction:ltr;">Tiandy</span>
        </div>
        <div style="font-size:9px; font-weight:700; color:#047857;">نمایندگی سیستم‌های نظارت تصویری و امنیتی</div>
      </div>
    </div>
  `;
}
