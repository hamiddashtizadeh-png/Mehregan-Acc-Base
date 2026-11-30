import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { setupFetchInterceptor } from './utils/apiClient';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationDialogProvider } from './contexts/NotificationDialogContext';

// Initialize global fetch interceptor safely (handles read-only / getter-only window.fetch)
setupFetchInterceptor();

// In development, ensure any stale dev service worker registration is released
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const reg of registrations) {
      reg.unregister();
    }
  });
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <ErrorBoundary>
      <NotificationDialogProvider>
        <App />
      </NotificationDialogProvider>
    </ErrorBoundary>
  );
}
