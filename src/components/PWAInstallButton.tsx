import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { MonitorDown, Download, X, CheckCircle2 } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'button' | 'compact' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'button' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [installedNotice, setInstalledNotice] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowGuide(true);
      return;
    }

    if (isInstallable) {
      const success = await install();
      if (success) {
        setInstalledNotice(true);
        setTimeout(() => setInstalledNotice(false), 4000);
      }
    } else {
      setShowGuide(true);
    }
  };

  if (installedNotice) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-semibold animate-pulse">
        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
        <span>اپلیکیشن دسکتاپ مهرگان نصب گردید</span>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-700 dark:text-sky-300 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
          title="نصب به‌عنوان برنامه مستقل دسکتاپ ویندوز یا موبایل (PWA Standalone)"
        >
          <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="hidden sm:inline">نصب برنامه</span>
        </button>

        {showGuide && <InstallGuideModal onClose={() => setShowGuide(false)} isIOS={isIOS} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-sky-950/25 border border-sky-400/20 transition-all duration-200 active:scale-95 cursor-pointer"
      >
        <MonitorDown className="w-4 h-4 text-sky-100 shrink-0" />
        <span>نصب برنامه مستقل دسکتاپ (PWA Standalone)</span>
      </button>

      {showGuide && <InstallGuideModal onClose={() => setShowGuide(false)} isIOS={isIOS} />}
    </>
  );
};

interface InstallGuideModalProps {
  onClose: () => void;
  isIOS: boolean;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({ onClose, isIOS }) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-5 text-slate-100 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن راهنما"
          className="absolute top-4 left-4 p-1 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
            <MonitorDown className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">نصب برنامه مستقل دسکتاپ و موبایل (PWA)</h3>
            <p className="text-xs text-slate-400">اجرا در پنجره مستقل ویندوز با پشتیبانی آفلاین</p>
          </div>
        </div>

        {isIOS ? (
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
            <p className="font-semibold text-sky-300">برای آیفون و آیپد (Safari):</p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
              <li>دکمه <strong className="text-white">Share (اشتراک‌گذاری)</strong> در نوار Safari را لمس کنید.</li>
              <li>گزینه <strong className="text-emerald-400">Add to Home Screen</strong> را انتخاب کنید.</li>
              <li>روی <strong className="text-sky-400">Add</strong> بزنید تا برنامه نصب شود.</li>
            </ol>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
            <p className="font-semibold text-sky-300">برای دسکتاپ ویندوز (Microsoft Edge / Google Chrome):</p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
              <li>در انتهای نوار آدرس مرورگر، روی آیکون <strong className="text-emerald-400">نصب برنامه (Install / App)</strong> کلیک کنید.</li>
              <li>یا از منوی سه‌نقطه مرورگر مسیر <strong className="text-white">Apps &gt; Install this site as an app</strong> را انتخاب نمایید.</li>
              <li>پس از نصب، آیکون <strong className="text-sky-400">مهرگان</strong> روی دسکتاپ و Start Menu ویندوز ایجاد و در پنجره مستقل باز می‌شود.</li>
            </ol>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-xl text-xs transition border border-slate-700 cursor-pointer"
        >
          متوجه شدم
        </button>
      </div>
    </div>
  );
};
