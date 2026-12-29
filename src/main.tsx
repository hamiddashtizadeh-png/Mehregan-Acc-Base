import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import { setupFetchInterceptor } from './utils/apiClient';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationDialogProvider } from './contexts/NotificationDialogContext';
import { ToastProvider } from './components/ui/ToastProvider';

// Initialize global fetch interceptor safely (handles read-only / getter-only window.fetch and file:// base URL)
setupFetchInterceptor();

// Replace native English HTML5 validation tooltips ("Please fill out this field") with Persian globally
if (typeof window !== 'undefined') {
  const resolvePersianValidityMessage = (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string => {
    const v = el.validity;
    if (!v || v.valid) return '';
    if (v.valueMissing) {
      return el.tagName === 'SELECT'
        ? 'لطفاً یک گزینه را انتخاب کنید.'
        : 'لطفاً این فیلد ضروری را تکمیل کنید.';
    }
    if (v.typeMismatch) {
      const t = (el as HTMLInputElement).type;
      if (t === 'email') return 'لطفاً یک نشانی ایمیل معتبر وارد کنید.';
      if (t === 'url') return 'لطفاً یک نشانی وب (URL) معتبر وارد کنید.';
      return 'مقدار واردشده با نوع فیلد هم‌خوانی ندارد.';
    }
    if (v.tooShort) {
      const minLen = (el as HTMLInputElement).minLength;
      return `حداقل طول مجاز ${minLen.toLocaleString('fa-IR')} کاراکتر است.`;
    }
    if (v.tooLong) {
      const maxLen = (el as HTMLInputElement).maxLength;
      return `حداکثر طول مجاز ${maxLen.toLocaleString('fa-IR')} کاراکتر است.`;
    }
    if (v.rangeUnderflow) {
      const minVal = (el as HTMLInputElement).min;
      return `مقدار واردشده نباید کمتر از ${minVal} باشد.`;
    }
    if (v.rangeOverflow) {
      const maxVal = (el as HTMLInputElement).max;
      return `مقدار واردشده نباید بیشتر از ${maxVal} باشد.`;
    }
    if (v.stepMismatch) return 'مقدار واردشده با گام عددی مجاز مطابقت ندارد.';
    if (v.patternMismatch) return 'قالب مقدار واردشده معتبر نیست.';
    return 'لطفاً مقدار معتبر وارد کنید.';
  };

  document.addEventListener(
    'invalid',
    (e) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        const msg = resolvePersianValidityMessage(target);
        if (msg) {
          target.setCustomValidity(msg);
        }
      }
    },
    true
  );

  const clearCustomValidity = (e: Event) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      if (target.validationMessage) {
        target.setCustomValidity('');
      }
    }
  };
  document.addEventListener('input', clearCustomValidity, true);
  document.addEventListener('change', clearCustomValidity, true);
}

// Register PWA Service Worker over HTTP/HTTPS (skip in file:// Electron portable runtime)
if (typeof window !== 'undefined' && window.location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onOfflineReady() {
        window.dispatchEvent(new CustomEvent('mehregan:pwa-offline-ready'));
      },
      onNeedRefresh() {
        window.dispatchEvent(new CustomEvent('mehregan:pwa-need-refresh'));
      },
    });
  } catch {
    // ignore SW registration failure on unsupported origins
  }
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <ErrorBoundary>
      <NotificationDialogProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </NotificationDialogProvider>
    </ErrorBoundary>
  );
}
