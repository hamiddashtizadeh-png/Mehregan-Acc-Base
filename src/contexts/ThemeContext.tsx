import React, { createContext, useContext, useEffect, useLayoutEffect, useState, useMemo, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'cyan' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose';

export interface AccentColorConfig {
  id: AccentColor;
  nameFa: string;
  descriptionFa: string;
  primary: string;
  primaryDark: string;
  hover: string;
  hoverDark: string;
  subtleBgLight: string;
  subtleBgDark: string;
  borderLight: string;
  borderDark: string;
  textLight: string;
  textDark: string;
  ring: string;
  hex: string;
}

export const ACCENT_PALETTE: Record<AccentColor, AccentColorConfig> = {
  cyan: {
    id: 'cyan',
    nameFa: 'فیروزه‌ای مدرن (پیش‌فرض ERP)',
    descriptionFa: 'ظاهر استاندارد مدرن با تم سرمه‌ای عمیق و هایلایت فیروزه‌ای پرانرژی',
    primary: '#0891b2',
    primaryDark: '#06b6d4',
    hover: '#0e7490',
    hoverDark: '#22d3ee',
    subtleBgLight: 'bg-cyan-50',
    subtleBgDark: 'bg-cyan-950/40',
    borderLight: 'border-cyan-200',
    borderDark: 'border-cyan-800',
    textLight: 'text-cyan-800',
    textDark: 'text-cyan-300',
    ring: 'focus-visible:ring-cyan-500',
    hex: '#06b6d4',
  },
  blue: {
    id: 'blue',
    nameFa: 'آبی سلطنتی و یاقوتی',
    descriptionFa: 'پالت رسمی سازمانی، مناسب شرکت‌های بازرگانی و هلدینگ‌های مالی',
    primary: '#2563eb',
    primaryDark: '#3b82f6',
    hover: '#1d4ed8',
    hoverDark: '#60a5fa',
    subtleBgLight: 'bg-blue-50',
    subtleBgDark: 'bg-blue-950/40',
    borderLight: 'border-blue-200',
    borderDark: 'border-blue-800',
    textLight: 'text-blue-800',
    textDark: 'text-blue-300',
    ring: 'focus-visible:ring-blue-500',
    hex: '#2563eb',
  },
  emerald: {
    id: 'emerald',
    nameFa: 'سبز زمردی و جنگلی',
    descriptionFa: 'حس رشد، تراز مثبت و ثبات اقتصادی، عالی برای حسابداری و خزانه‌داری',
    primary: '#059669',
    primaryDark: '#10b981',
    hover: '#047857',
    hoverDark: '#34d399',
    subtleBgLight: 'bg-emerald-50',
    subtleBgDark: 'bg-emerald-950/40',
    borderLight: 'border-emerald-200',
    borderDark: 'border-emerald-800',
    textLight: 'text-emerald-800',
    textDark: 'text-emerald-300',
    ring: 'focus-visible:ring-emerald-500',
    hex: '#059669',
  },
  amber: {
    id: 'amber',
    nameFa: 'طلایی و کهربایی ایرانی',
    descriptionFa: 'الهام‌گرفته از صنف طلا، جواهر و تجارت کالاهای نفیس و ارزشمند',
    primary: '#d97706',
    primaryDark: '#f59e0b',
    hover: '#b45309',
    hoverDark: '#fbbf24',
    subtleBgLight: 'bg-amber-50',
    subtleBgDark: 'bg-amber-950/40',
    borderLight: 'border-amber-200',
    borderDark: 'border-amber-800',
    textLight: 'text-amber-900',
    textDark: 'text-amber-300',
    ring: 'focus-visible:ring-amber-500',
    hex: '#d97706',
  },
  violet: {
    id: 'violet',
    nameFa: 'بنفش رویال و لوکس',
    descriptionFa: 'رنگ نوآورانه و مدرن، مناسب شرکت‌های فناوری، خدمات مهندسی و نرم‌افزار',
    primary: '#7c3aed',
    primaryDark: '#8b5cf6',
    hover: '#6d28d9',
    hoverDark: '#a78bfa',
    subtleBgLight: 'bg-purple-50',
    subtleBgDark: 'bg-purple-950/40',
    borderLight: 'border-purple-200',
    borderDark: 'border-purple-800',
    textLight: 'text-purple-900',
    textDark: 'text-purple-300',
    ring: 'focus-visible:ring-purple-500',
    hex: '#7c3aed',
  },
  rose: {
    id: 'rose',
    nameFa: 'مرجانی و یاقوت سرخ',
    descriptionFa: 'رنگ پویا با کنتراست فوق‌العاده بالا، برجسته‌کننده اعداد و شاخص‌ها',
    primary: '#e11d48',
    primaryDark: '#f43f5e',
    hover: '#be123c',
    hoverDark: '#fb7185',
    subtleBgLight: 'bg-rose-50',
    subtleBgDark: 'bg-rose-950/40',
    borderLight: 'border-rose-200',
    borderDark: 'border-rose-800',
    textLight: 'text-rose-900',
    textDark: 'text-rose-300',
    ring: 'focus-visible:ring-rose-500',
    hex: '#e11d48',
  },
};

interface ThemeContextType {
  mode: ThemeMode;
  accent: AccentColor;
  resolvedMode: 'light' | 'dark';
  isDark: boolean;
  accentConfig: AccentColorConfig;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentColor) => void;
  isThemeModalOpen: boolean;
  openThemeModal: () => void;
  closeThemeModal: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const getUserModeStorageKey = (userId?: number | string): string => {
  return userId ? `mehregan_theme_mode_user_${userId}` : 'mehregan_theme_mode';
};

export const getUserAccentStorageKey = (userId?: number | string): string => {
  return userId ? `mehregan_theme_accent_user_${userId}` : 'mehregan_theme_accent';
};

export const getStoredUserMode = (userId?: number | string): ThemeMode => {
  try {
    if (userId) {
      const userKey = getUserModeStorageKey(userId);
      const userStored = localStorage.getItem(userKey);
      if (userStored === 'light' || userStored === 'dark' || userStored === 'system') {
        return userStored;
      }
    }
    const globalStored = localStorage.getItem('mehregan_theme_mode');
    if (globalStored === 'light' || globalStored === 'dark' || globalStored === 'system') {
      return globalStored;
    }
  } catch {
    // fallback
  }
  return 'light'; // Clean default for users without custom settings
};

export const getStoredUserAccent = (userId?: number | string): AccentColor => {
  try {
    if (userId) {
      const userKey = getUserAccentStorageKey(userId);
      const userStored = localStorage.getItem(userKey);
      if (userStored && userStored in ACCENT_PALETTE) {
        return userStored as AccentColor;
      }
    }
    const globalStored = localStorage.getItem('mehregan_theme_accent');
    if (globalStored && globalStored in ACCENT_PALETTE) {
      return globalStored as AccentColor;
    }
  } catch {
    // fallback
  }
  return 'cyan'; // Clean default for users without custom settings
};

export const ThemeProvider: React.FC<{
  children: React.ReactNode;
  userId?: number | string;
}> = ({ children, userId }) => {
  // Track previous userId to adjust state synchronously during render before paint (0-frame FOPT)
  const [prevUserId, setPrevUserId] = useState<number | string | undefined>(userId);
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredUserMode(userId));
  const [accent, setAccentState] = useState<AccentColor>(() => getStoredUserAccent(userId));

  // React official pattern: adjust state during render if prop changes (happens before paint)
  if (prevUserId !== userId) {
    setPrevUserId(userId);
    setModeState(getStoredUserMode(userId));
    setAccentState(getStoredUserAccent(userId));
  }

  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);

  // Listen to OS system color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    } else {
      mediaQuery.addListener(handler);
      return () => mediaQuery.removeListener(handler);
    }
  }, []);

  const resolvedMode: 'light' | 'dark' = useMemo(() => {
    if (mode === 'system') {
      return systemIsDark ? 'dark' : 'light';
    }
    return mode;
  }, [mode, systemIsDark]);

  const isDark = resolvedMode === 'dark';
  const accentConfig = useMemo(() => ACCENT_PALETTE[accent] || ACCENT_PALETTE.cyan, [accent]);

  // Synchronously apply DOM and CSS variables before paint to eliminate any visual flicker
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;

    // Toggle dark class
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Explicitly synchronize browser and CSS color-scheme
    root.style.colorScheme = isDark ? 'dark' : 'light';

    // Set attributes for CSS selectors
    root.setAttribute('data-theme-mode', mode);
    root.setAttribute('data-theme-resolved', resolvedMode);
    root.setAttribute('data-theme-accent', accent);

    // Dynamic accent CSS custom variables
    const activeHex = isDark ? accentConfig.primaryDark : accentConfig.primary;
    const activeHover = isDark ? accentConfig.hoverDark : accentConfig.hover;
    root.style.setProperty('--color-brand-primary', activeHex);
    root.style.setProperty('--color-brand-hover', activeHover);
    root.style.setProperty('--theme-primary', activeHex);
    root.style.setProperty('--theme-primary-hover', activeHover);
    root.style.setProperty('--theme-top-bar', activeHex);
    root.style.setProperty('--theme-accent-hex', accentConfig.hex);

    // Dynamic accent gradient matching active theme & light/dark mode
    const activeGradient = isDark
      ? `linear-gradient(135deg, color-mix(in srgb, ${activeHex} 75%, #020617) 0%, color-mix(in srgb, ${activeHex} 45%, #0f172a) 100%)`
      : `linear-gradient(135deg, color-mix(in srgb, ${activeHex} 85%, #0f172a) 0%, color-mix(in srgb, ${activeHex} 60%, #020617) 100%)`;
    root.style.setProperty('--theme-accent-gradient', activeGradient);

    // Dedicated Primary Button contrast-safe variables (WCAG 2.1 AA/AAA)
    let btnPrimaryBg: string;
    let btnPrimaryHover: string;
    let btnPrimaryText: string;

    if (isDark) {
      btnPrimaryBg = accentConfig.primaryDark;
      btnPrimaryHover = accentConfig.hoverDark;
      btnPrimaryText = '#020617'; // slate-950 guarantees 4.76:1 to 9.39:1 on primary, 7.41:1 to 12.08:1 on hover
    } else {
      switch (accent) {
        case 'cyan':
          btnPrimaryBg = '#0e7490';
          btnPrimaryHover = '#155e75';
          break;
        case 'emerald':
          btnPrimaryBg = '#047857';
          btnPrimaryHover = '#065f46';
          break;
        case 'amber':
          btnPrimaryBg = '#b45309';
          btnPrimaryHover = '#92400e';
          break;
        default:
          btnPrimaryBg = accentConfig.primary;
          btnPrimaryHover = accentConfig.hover;
          break;
      }
      btnPrimaryText = '#ffffff'; // guarantees 4.70:1 to 5.70:1 on primary, 6.29:1 to 7.68:1 on hover
    }

    root.style.setProperty('--theme-btn-primary-bg', btnPrimaryBg);
    root.style.setProperty('--theme-btn-primary-hover', btnPrimaryHover);
    root.style.setProperty('--theme-btn-primary-text', btnPrimaryText);

    // Dispatch global event for non-react listeners
    window.dispatchEvent(
      new CustomEvent('mehregan_theme_system_changed', {
        detail: { mode, resolvedMode, accent, isDark, userId },
      })
    );
  }, [mode, resolvedMode, accent, isDark, accentConfig, userId]);

  // DOM cleanup on ThemeProvider unmount (e.g. Logout): reset DOM to default ERP Light/Cyan
  useLayoutEffect(() => {
    return () => {
      if (typeof document === 'undefined') return;
      const root = document.documentElement;
      root.classList.remove('dark');
      root.setAttribute('data-theme-mode', 'light');
      root.setAttribute('data-theme-resolved', 'light');
      root.setAttribute('data-theme-accent', 'cyan');
      root.style.setProperty('--color-brand-primary', ACCENT_PALETTE.cyan.primary);
      root.style.setProperty('--color-brand-hover', ACCENT_PALETTE.cyan.hover);
      root.style.setProperty('--theme-primary', ACCENT_PALETTE.cyan.primary);
      root.style.setProperty('--theme-primary-hover', ACCENT_PALETTE.cyan.hover);
      root.style.setProperty('--theme-top-bar', ACCENT_PALETTE.cyan.primary);
      root.style.setProperty('--theme-accent-hex', ACCENT_PALETTE.cyan.hex);
      root.style.setProperty(
        '--theme-accent-gradient',
        'linear-gradient(135deg, color-mix(in srgb, #0284c7 85%, #0f172a) 0%, color-mix(in srgb, #0284c7 60%, #020617) 100%)'
      );
      root.style.setProperty('--theme-btn-primary-bg', '#0e7490');
      root.style.setProperty('--theme-btn-primary-hover', '#155e75');
      root.style.setProperty('--theme-btn-primary-text', '#ffffff');
    };
  }, []);

  const setMode = useCallback(
    (newMode: ThemeMode) => {
      setModeState(newMode);
      try {
        localStorage.setItem('mehregan_theme_mode', newMode);
        if (userId) {
          localStorage.setItem(getUserModeStorageKey(userId), newMode);
        }
      } catch {
        // ignore
      }
    },
    [userId]
  );

  const setAccent = useCallback(
    (newAccent: AccentColor) => {
      setAccentState(newAccent);
      try {
        localStorage.setItem('mehregan_theme_accent', newAccent);
        if (userId) {
          localStorage.setItem(getUserAccentStorageKey(userId), newAccent);
        }
      } catch {
        // ignore
      }
    },
    [userId]
  );

  const openThemeModal = useCallback(() => setIsThemeModalOpen(true), []);
  const closeThemeModal = useCallback(() => setIsThemeModalOpen(false), []);

  const value = useMemo(
    () => ({
      mode,
      accent,
      resolvedMode,
      isDark,
      accentConfig,
      setMode,
      setAccent,
      isThemeModalOpen,
      openThemeModal,
      closeThemeModal,
    }),
    [
      mode,
      accent,
      resolvedMode,
      isDark,
      accentConfig,
      setMode,
      setAccent,
      isThemeModalOpen,
      openThemeModal,
      closeThemeModal,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
