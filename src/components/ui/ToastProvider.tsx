import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  message: string;
  title?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem {
  id: string;
  message: string;
  title?: string;
  variant: ToastVariant;
  durationMs: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions | string, variant?: ToastVariant) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const TOAST_EVENT_NAME = 'mehregan:toast';

/**
 * Global non-blocking toast trigger usable from anywhere (components, handlers, utilities).
 */
export function showToast(
  options: ToastOptions | string,
  variant: ToastVariant = 'info'
): void {
  if (typeof window === 'undefined') return;
  const detail: ToastOptions =
    typeof options === 'string' ? { message: options, variant } : { variant, ...options };
  if (!detail.message) return;
  window.dispatchEvent(new CustomEvent<ToastOptions>(TOAST_EVENT_NAME, { detail }));
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (ctx) return ctx;
  return {
    showToast,
    dismissToast: () => {},
  };
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    container: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    progressBar: string;
  }
> = {
  success: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-emerald-200 dark:border-emerald-800/80 text-slate-900 dark:text-slate-100',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    progressBar: 'bg-emerald-500',
  },
  error: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-rose-200 dark:border-rose-800/80 text-slate-900 dark:text-slate-100',
    icon: AlertCircle,
    iconClass: 'text-rose-600 dark:text-rose-400',
    progressBar: 'bg-rose-500',
  },
  warning: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-amber-200 dark:border-amber-800/80 text-slate-900 dark:text-slate-100',
    icon: AlertTriangle,
    iconClass: 'text-amber-600 dark:text-amber-400',
    progressBar: 'bg-amber-500',
  },
  info: {
    container:
      'bg-white/95 dark:bg-slate-900/95 border-sky-200 dark:border-sky-800/80 text-slate-900 dark:text-slate-100',
    icon: Info,
    iconClass: 'text-sky-600 dark:text-sky-400',
    progressBar: 'bg-sky-500',
  },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (options: ToastOptions | string, fallbackVariant: ToastVariant = 'info') => {
      const normalized: ToastOptions =
        typeof options === 'string'
          ? { message: options, variant: fallbackVariant }
          : { variant: fallbackVariant, ...options };
      if (!normalized.message) return;

      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const durationMs = normalized.durationMs ?? 3600;
      const item: ToastItem = {
        id,
        message: normalized.message,
        title: normalized.title,
        variant: normalized.variant ?? 'info',
        durationMs,
      };

      setToasts((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    },
    [dismissToast]
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ToastOptions>).detail;
      if (detail?.message) {
        pushToast(detail);
      }
    };
    window.addEventListener(TOAST_EVENT_NAME, handler);
    return () => window.removeEventListener(TOAST_EVENT_NAME, handler);
  }, [pushToast]);

  return (
    <ToastContext.Provider value={{ showToast: pushToast, dismissToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          dir="rtl"
          aria-live="polite"
          aria-atomic="true"
          className="fixed bottom-4 left-4 z-[120] flex flex-col gap-2.5 w-[min(92vw,360px)] pointer-events-none no-print"
        >
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            const Icon = style.icon;
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto relative overflow-hidden rounded-2xl border shadow-xl backdrop-blur-md p-3.5 flex items-start gap-3 transition-all duration-200 animate-in slide-in-from-bottom-3 fade-in ${style.container}`}
              >
                <div className="shrink-0 mt-0.5">
                  <Icon className={`w-5 h-5 ${style.iconClass}`} />
                </div>
                <div className="min-w-0 flex-1 text-right">
                  {toast.title && (
                    <div className="text-xs font-extrabold leading-tight mb-0.5">
                      {toast.title}
                    </div>
                  )}
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                    {toast.message}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="بستن اعلان"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 right-0 left-0 h-0.5 opacity-80 ${style.progressBar}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};
