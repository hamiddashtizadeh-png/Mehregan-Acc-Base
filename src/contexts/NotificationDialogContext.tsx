import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BellRing,
  HelpCircle,
  X,
  Check,
} from 'lucide-react';

export type DialogKind = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface DialogOptions {
  title?: string;
  details?: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
}

interface QueuedDialogItem extends DialogOptions {
  id: string;
  kind: DialogKind;
  message: string;
  resolve?: (confirmed: boolean) => void;
}

interface NotificationDialogContextValue {
  showDialog: (kind: DialogKind, message: string, options?: DialogOptions) => Promise<boolean>;
  showSuccess: (message: string, options?: DialogOptions) => Promise<boolean>;
  showError: (message: string, options?: DialogOptions) => Promise<boolean>;
  showWarning: (message: string, options?: DialogOptions) => Promise<boolean>;
  showInfo: (message: string, options?: DialogOptions) => Promise<boolean>;
  showConfirm: (message: string, options?: DialogOptions) => Promise<boolean>;
}

const NotificationDialogContext = createContext<NotificationDialogContextValue | null>(null);

// Imperative global dispatcher bridge so non-React helpers or any module can trigger sleek dialogs
type EnqueueHandler = (item: Omit<QueuedDialogItem, 'id'>) => Promise<boolean>;

let activeEnqueueHandler: EnqueueHandler | null = null;
const pendingBeforeMountQueue: Array<{
  item: Omit<QueuedDialogItem, 'id'>;
  resolve: (v: boolean) => void;
}> = [];

function dispatchGlobalDialog(item: Omit<QueuedDialogItem, 'id'>): Promise<boolean> {
  if (activeEnqueueHandler) {
    return activeEnqueueHandler(item);
  }
  return new Promise<boolean>((resolve) => {
    pendingBeforeMountQueue.push({ item, resolve });
  });
}

export const appDialog = {
  success: (message: string, options?: DialogOptions) =>
    dispatchGlobalDialog({ kind: 'success', message, ...options }),
  error: (message: string, options?: DialogOptions) =>
    dispatchGlobalDialog({ kind: 'error', message, ...options }),
  warning: (message: string, options?: DialogOptions) =>
    dispatchGlobalDialog({ kind: 'warning', message, ...options }),
  info: (message: string, options?: DialogOptions) =>
    dispatchGlobalDialog({ kind: 'info', message, ...options }),
  confirm: (message: string, options?: DialogOptions) =>
    dispatchGlobalDialog({ kind: 'confirm', message, ...options }),
  notify: (
    type: 'success' | 'error' | 'warning' | 'info' | 'SUCCESS' | 'ERROR' | 'WARNING' | 'INFO',
    message: string,
    options?: DialogOptions
  ) => {
    const normalized = type.toLowerCase() as 'success' | 'error' | 'warning' | 'info';
    return dispatchGlobalDialog({ kind: normalized, message, ...options });
  },
};

export const NotificationDialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [queue, setQueue] = useState<QueuedDialogItem[]>([]);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);

  const enqueue = useCallback((item: Omit<QueuedDialogItem, 'id'>): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      const id = `dlg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setQueue((prev) => [...prev, { ...item, id, resolve }]);
    });
  }, []);

  useEffect(() => {
    activeEnqueueHandler = enqueue;
    if (pendingBeforeMountQueue.length > 0) {
      const items = pendingBeforeMountQueue.splice(0, pendingBeforeMountQueue.length);
      items.forEach(({ item, resolve }) => {
        enqueue(item).then(resolve);
      });
    }
    return () => {
      if (activeEnqueueHandler === enqueue) {
        activeEnqueueHandler = null;
      }
    };
  }, [enqueue]);

  const current = queue[0] || null;

  const closeCurrent = useCallback((result: boolean) => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      if (head?.resolve) {
        head.resolve(result);
      }
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => {
      primaryBtnRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCurrent(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [current, closeCurrent]);

  const showDialog = useCallback(
    (kind: DialogKind, message: string, options?: DialogOptions) =>
      enqueue({ kind, message, ...options }),
    [enqueue]
  );

  const showSuccess = useCallback(
    (message: string, options?: DialogOptions) => enqueue({ kind: 'success', message, ...options }),
    [enqueue]
  );
  const showError = useCallback(
    (message: string, options?: DialogOptions) => enqueue({ kind: 'error', message, ...options }),
    [enqueue]
  );
  const showWarning = useCallback(
    (message: string, options?: DialogOptions) => enqueue({ kind: 'warning', message, ...options }),
    [enqueue]
  );
  const showInfo = useCallback(
    (message: string, options?: DialogOptions) => enqueue({ kind: 'info', message, ...options }),
    [enqueue]
  );
  const showConfirm = useCallback(
    (message: string, options?: DialogOptions) => enqueue({ kind: 'confirm', message, ...options }),
    [enqueue]
  );

  const getVisualConfig = (item: QueuedDialogItem) => {
    if (item.kind === 'success') {
      return {
        defaultTitle: 'عملیات با موفقیت انجام شد',
        topBarClass: 'bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500',
        haloClass:
          'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/70 ring-4 ring-emerald-500/10',
        btnClass:
          'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
        Icon: CheckCircle2,
        confirmLabel: item.confirmText || 'تایید و بستن',
      };
    }
    if (item.kind === 'error') {
      return {
        defaultTitle: 'خطا در انجام عملیات',
        topBarClass: 'bg-gradient-to-r from-rose-500 via-red-500 to-rose-600',
        haloClass:
          'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/70 ring-4 ring-rose-500/10',
        btnClass:
          'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20',
        Icon: XCircle,
        confirmLabel: item.confirmText || 'متوجه شدم',
      };
    }
    if (item.kind === 'warning') {
      return {
        defaultTitle: 'هشدار و توجه',
        topBarClass: 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500',
        haloClass:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/70 ring-4 ring-amber-500/10',
        btnClass:
          'bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/20',
        Icon: AlertTriangle,
        confirmLabel: item.confirmText || 'متوجه شدم',
      };
    }
    if (item.kind === 'confirm') {
      const destructive = Boolean(item.isDestructive);
      return {
        defaultTitle: destructive ? 'تایید عملیات حساس' : 'تایید انجام عملیات',
        topBarClass: destructive
          ? 'bg-gradient-to-r from-rose-500 via-red-500 to-rose-600'
          : 'bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500',
        haloClass: destructive
          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/70 ring-4 ring-rose-500/10'
          : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800/70 ring-4 ring-cyan-500/10',
        btnClass: destructive
          ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
          : 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-md shadow-cyan-600/20',
        Icon: destructive ? AlertTriangle : HelpCircle,
        confirmLabel: item.confirmText || 'بله، تایید می‌کنم',
      };
    }
    return {
      defaultTitle: 'اعلان سامانه',
      topBarClass: 'bg-gradient-to-r from-sky-400 via-cyan-500 to-blue-500',
      haloClass:
        'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/70 ring-4 ring-sky-500/10',
      btnClass:
        'bg-sky-600 hover:bg-sky-700 text-white shadow-md shadow-sky-600/20',
      Icon: BellRing,
      confirmLabel: item.confirmText || 'بستن',
    };
  };

  return (
    <NotificationDialogContext.Provider
      value={{
        showDialog,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        showConfirm,
      }}
    >
      {children}

      {current && (() => {
        const cfg = getVisualConfig(current);
        const StatusIcon = cfg.Icon;

        return (
          <div
            className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
            dir="rtl"
            role="dialog"
            aria-modal="true"
            onClick={() => closeCurrent(false)}
          >
            <div
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden text-right animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sleek Top Color Accent Bar */}
              <div className={`h-1.5 w-full ${cfg.topBarClass}`} />

              {/* Top Utility Row */}
              <div className="px-5 pt-3.5 flex items-center justify-between">
                {queue.length > 1 ? (
                  <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 font-mono">
                    ۱ از {queue.length} اعلان
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => closeCurrent(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Centered Icon Halo & Content */}
              <div className="px-6 pb-5 pt-1 text-center space-y-3.5">
                <div
                  className={`w-14 h-14 rounded-2xl border mx-auto flex items-center justify-center ${cfg.haloClass}`}
                >
                  <StatusIcon className="w-7 h-7 stroke-[2.2]" />
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                    {current.title || cfg.defaultTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium whitespace-pre-line break-words">
                    {current.message}
                  </p>
                </div>

                {current.details && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 text-right leading-relaxed font-mono whitespace-pre-line">
                    {current.details}
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="px-6 py-4 bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2.5">
                {current.kind === 'confirm' && (
                  <button
                    type="button"
                    onClick={() => closeCurrent(false)}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {current.cancelText || 'انصراف'}
                  </button>
                )}
                <button
                  ref={primaryBtnRef}
                  type="button"
                  onClick={() => closeCurrent(true)}
                  className={`${
                    current.kind === 'confirm' ? 'flex-1' : 'min-w-[140px]'
                  } py-2.5 px-6 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer focus-ring ${cfg.btnClass}`}
                >
                  {current.kind === 'confirm' && <Check className="w-4 h-4" />}
                  <span>{cfg.confirmLabel}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </NotificationDialogContext.Provider>
  );
};

export function useNotificationDialog(): NotificationDialogContextValue {
  const ctx = useContext(NotificationDialogContext);
  if (ctx) return ctx;
  return {
    showDialog: (kind, message, options) => dispatchGlobalDialog({ kind, message, ...options }),
    showSuccess: (message, options) => appDialog.success(message, options),
    showError: (message, options) => appDialog.error(message, options),
    showWarning: (message, options) => appDialog.warning(message, options),
    showInfo: (message, options) => appDialog.info(message, options),
    showConfirm: (message, options) => appDialog.confirm(message, options),
  };
}
