import React from 'react';
import {
  X,
  Sun,
  Moon,
  Laptop,
  Check,
  Palette,
  Sparkles,
  TrendingUp,
  Receipt,
  Layers,
} from 'lucide-react';
import { useTheme, ACCENT_PALETTE, ThemeMode, AccentColor } from '../../contexts/ThemeContext';
import { Modal, Button, Card, Badge } from '../ui';

interface ThemeSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ThemeSelectorModal: React.FC<ThemeSelectorModalProps> = ({ isOpen, onClose }) => {
  const { mode, accent, resolvedMode, isDark, accentConfig, setMode, setAccent } = useTheme();

  if (!isOpen) return null;

  const modeOptions: { id: ThemeMode; labelFa: string; subFa: string; icon: React.ElementType }[] = [
    {
      id: 'light',
      labelFa: 'حالت روشن (Light)',
      subFa: 'پیش‌فرض سازمانی با پس‌زمینه شفاف، سفیدی پاکیزه و کنتراست بالای اسناد مالی',
      icon: Sun,
    },
    {
      id: 'dark',
      labelFa: 'حالت تاریک (Dark)',
      subFa: 'سرمه‌ای عمیق و تیره برای کاهش خستگی چشم و مصرف انرژی در ساعات طولانی کار',
      icon: Moon,
    },
    {
      id: 'system',
      labelFa: 'پیروی از سیستم (Auto)',
      subFa: 'تغییر هوشمندانه همگام با تنظیمات سراسری سیستم‌عامل رایانه یا گوشی کاربر',
      icon: Laptop,
    },
  ];

  const accentKeys = Object.keys(ACCENT_PALETTE) as AccentColor[];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="مدیریت و سفارشی‌سازی ظاهر سامانه (Theme System)"
      subtitle="تنظیم ظاهر و رنگ‌های اختصاصی ERP مهرگان با اعمال آنی در تمام بخش‌ها"
      size="xl"
    >
      <div className="space-y-6 text-right dir-rtl">
        {/* Section 1: Mode Selection */}
        <div>
          <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2">
            ۱. انتخاب حالت روشنایی (Theme Mode)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {modeOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between cursor-pointer focus-ring relative ${
                    isSelected
                      ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/30 text-slate-900 dark:text-white shadow-sm ring-2 ring-cyan-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-cyan-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center text-xs">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-black block text-slate-900 dark:text-white">
                      {opt.labelFa}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {opt.subFa}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: Accent Color Palette */}
        <div>
          <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2">
            ۲. پالت رنگ تأکیدی (Accent Color)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {accentKeys.map((key) => {
              const pal = ACCENT_PALETTE[key];
              const isSelected = accent === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAccent(key)}
                  className={`p-3 rounded-2xl border text-right transition-all flex items-start gap-3 cursor-pointer focus-ring ${
                    isSelected
                      ? 'border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800/80 shadow-xs ring-2 ring-slate-900/10 dark:ring-white/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-white shadow-xs"
                    style={{ backgroundColor: pal.hex }}
                  >
                    {isSelected ? <Check className="w-4 h-4 stroke-[3]" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-extrabold block text-slate-900 dark:text-white truncate">
                      {pal.nameFa}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                      {pal.hex}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: High-Fidelity Real-time Preview with Financial Tabular Digits */}
        <div>
          <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
            <span>پیش‌نمایش زنده المان‌ها و خوانایی مبالغ مالی</span>
          </label>

          <div
            className={`p-4 rounded-2xl border transition-all ${
              isDark
                ? 'bg-[#0f172a] border-slate-800 text-slate-100'
                : 'bg-slate-50 border-slate-200/90 text-slate-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full animate-pulse"
                  style={{ backgroundColor: accentConfig.hex }}
                />
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                  فاکتور فروش شماره ۱۴۰۵-۰۲۸
                </span>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: isDark ? `${accentConfig.hex}25` : `${accentConfig.hex}15`,
                    color: isDark ? accentConfig.primaryDark : accentConfig.primary,
                  }}
                >
                  تأییدشده و تسویه
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                ۱۴۰۵/۰۲/۱۵ · ساعت ۱۴:۳۲
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-3">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-semibold">
                  مبلغ ناخالص فاکتور:
                </span>
                <span className="text-sm font-black font-mono tracking-tight text-slate-900 dark:text-white tabular-nums block mt-1">
                  ۲۴۵,۸۰۰,۰۰۰ <span className="text-[10px] font-sans font-bold text-slate-400">ریال</span>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-semibold">
                  سود ناخالص عملیاتی:
                </span>
                <span
                  className="text-sm font-black font-mono tracking-tight tabular-nums block mt-1"
                  style={{ color: isDark ? accentConfig.primaryDark : accentConfig.primary }}
                >
                  +۵۸,۳۰۰,۰۰۰ <span className="text-[10px] font-sans font-bold">ریال</span>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-semibold">
                  وضعیت خزانه و پرداخت:
                </span>
                <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-1">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>تسویه آنی از پوز بانک ملی</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  style={{ backgroundColor: accentConfig.hex }}
                  className="text-white text-xs font-extrabold px-3.5 py-1.5 rounded-xl transition-all shadow-xs"
                >
                  دکمه اصلی عملیات
                </button>
                <button
                  type="button"
                  className="border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors"
                >
                  دکمه ثانویه
                </button>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold">
                ذخیره‌سازی پایدار برای کاربر جاری فعال است
              </span>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setMode('light');
              setAccent('cyan');
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
          >
            بازنشانی به تنظیمات کارخانه
          </button>
          <Button variant="primary" size="md" onClick={onClose}>
            تأیید و بازگشت به سامانه
          </Button>
        </div>
      </div>
    </Modal>
  );
};
