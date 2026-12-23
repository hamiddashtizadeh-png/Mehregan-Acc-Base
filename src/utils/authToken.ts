const SESSION_TOKEN_KEY = 'mehregan_session_token';
const CSRF_TOKEN_KEY = 'mehregan_csrf_token';

export function isElectronDesktopRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    mehreganDesktop?: { isElectron?: boolean; isDesktop?: boolean };
    electronAPI?: { isElectron?: boolean };
  };
  if (win.mehreganDesktop?.isElectron || win.mehreganDesktop?.isDesktop) return true;
  if (win.electronAPI?.isElectron) return true;
  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent || '')) {
    return true;
  }
  return false;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    if (isElectronDesktopRuntime()) {
      // Remove any legacy persistent tokens written by older desktop versions
      // so reopening the Electron app always requires signing in again.
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
      window.localStorage.removeItem(CSRF_TOKEN_KEY);
      return window.sessionStorage;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  try {
    return getStorage()?.getItem(SESSION_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    const storage = getStorage();
    if (storage && token) {
      storage.setItem(SESSION_TOKEN_KEY, token);
    }
  } catch {
    // ignore storage quota / privacy errors
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getCsrfToken(): string | null {
  try {
    return getStorage()?.getItem(CSRF_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setCsrfToken(token: string): void {
  try {
    const storage = getStorage();
    if (storage && token) {
      storage.setItem(CSRF_TOKEN_KEY, token);
    }
  } catch {
    // ignore
  }
}

export function clearAllAuthTokens(): void {
  try {
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
    window.localStorage.removeItem(CSRF_TOKEN_KEY);
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    window.sessionStorage.removeItem(CSRF_TOKEN_KEY);
  } catch {
    // ignore
  }
}
