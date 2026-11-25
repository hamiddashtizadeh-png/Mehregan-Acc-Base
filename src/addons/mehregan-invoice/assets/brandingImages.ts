import { mehreganStoreImg as embeddedStoreImg } from './storeImage';

export const mehreganStoreImg: string = embeddedStoreImg;

// High-resolution vector seal for Persia Service 24-month Golden Warranty (fallback when external SVG is absent)
export const persiaWarrantyImg: string =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f59e0b"/>
          <stop offset="50%" stop-color="#fbbf24"/>
          <stop offset="100%" stop-color="#b45309"/>
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="54" fill="#fffbeb" stroke="url(#goldGrad)" stroke-width="5"/>
      <circle cx="60" cy="60" r="45" fill="none" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 3"/>
      <path d="M60 22 L84 32 V56 C84 74 72 88 60 95 C48 88 36 74 36 56 V32 Z" fill="url(#goldGrad)" opacity="0.92"/>
      <path d="M51 58 L57 65 L71 49" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="60" y="109" text-anchor="middle" font-family="Tahoma, sans-serif" font-size="9" font-weight="bold" fill="#92400e">24M WARRANTY</text>
    </svg>`
  );

// Clean vector icon badge for Tiandy CCTV equipment (fallback when tiandy_camera.jpg is absent)
export const tiandyCameraImg: string =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="camGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1d4ed8"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="20" fill="url(#camGrad)"/>
      <path d="M22 44 L80 34 L90 62 L32 72 Z" fill="#f8fafc"/>
      <circle cx="84" cy="49" r="9" fill="#0284c7" stroke="#e2e8f0" stroke-width="2.5"/>
      <circle cx="84" cy="49" r="3.5" fill="#38bdf8"/>
      <path d="M40 70 L40 90 L26 90" fill="none" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="60" y="108" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#93c5fd">TIANDY PRO</text>
    </svg>`
  );

// Clean vector portrait/monogram badge for store owner Hamid Dashtizadeh (fallback when hamid_dashtizadeh.jpg is absent)
export const hamidDashtizadehImg: string =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="ownerGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#065f46"/>
          <stop offset="100%" stop-color="#047857"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="20" fill="url(#ownerGrad)"/>
      <circle cx="60" cy="46" r="18" fill="#ecfdf5" opacity="0.95"/>
      <path d="M28 102 C28 80 42 70 60 70 C78 70 92 80 92 102" fill="#ecfdf5" opacity="0.95"/>
      <text x="60" y="114" text-anchor="middle" font-family="Tahoma, sans-serif" font-size="9" font-weight="bold" fill="#a7f3d0">MEHREGAN</text>
    </svg>`
  );
