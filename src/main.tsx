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
