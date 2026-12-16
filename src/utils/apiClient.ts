const DESKTOP_SERVER_URL_KEY = 'mehregan_desktop_server_url';
const DEFAULT_DESKTOP_SERVER_URL = 'http://127.0.0.1:47831';

export function isFileProtocolRuntime(): boolean {
  return typeof window !== 'undefined' && window.location?.protocol === 'file:';
}

export function getDesktopServerBaseUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_DESKTOP_SERVER_URL;
  try {
    const saved = localStorage.getItem(DESKTOP_SERVER_URL_KEY);
    if (saved && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
    const desktopBridge = (window as any).mehreganDesktop;
    if (desktopBridge && typeof desktopBridge.getServerUrlSync === 'function') {
      const ipcUrl = String(desktopBridge.getServerUrlSync() || '').trim();
      if (ipcUrl && /^https?:\/\//i.test(ipcUrl)) {
        return ipcUrl.replace(/\/+$/, '');
      }
    }
  } catch {
    // ignore storage failures
  }
  return DEFAULT_DESKTOP_SERVER_URL;
}

export function setDesktopServerBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  try {
    if (!cleaned) {
      localStorage.removeItem(DESKTOP_SERVER_URL_KEY);
    } else if (/^https?:\/\//i.test(cleaned)) {
      localStorage.setItem(DESKTOP_SERVER_URL_KEY, cleaned);
    }
  } catch {
    // ignore storage failures
  }
}

async function probeServerIdentity(baseUrl: string, timeoutMs = 900): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await window.fetch(`${baseUrl}/api/app-identity`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const json = await res.json();
    return Boolean(json && json.ok && json.app === 'mehregan-erp-suite');
  } catch {
    return false;
  }
}

export async function autoDiscoverDesktopServerUrl(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (!isFileProtocolRuntime()) return window.location.origin;

  const candidates: string[] = [];
  const pushUnique = (u?: string | null) => {
    if (!u || typeof u !== 'string') return;
    const clean = u.trim().replace(/\/+$/, '');
    if (/^https?:\/\//i.test(clean) && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  try {
    pushUnique(localStorage.getItem(DESKTOP_SERVER_URL_KEY));
  } catch {
    // ignore
  }

  const desktopBridge = (window as any).mehreganDesktop;
  if (desktopBridge && typeof desktopBridge.discoverServerUrl === 'function') {
    try {
      const ipcUrl = await desktopBridge.discoverServerUrl();
      pushUnique(ipcUrl);
    } catch {
      // ignore IPC failure
    }
  }

  pushUnique('http://127.0.0.1:47831');
  pushUnique('http://127.0.0.1:3000');

  for (const candidate of candidates) {
    if (await probeServerIdentity(candidate)) {
      setDesktopServerBaseUrl(candidate);
      return candidate;
    }
  }
  return null;
}

export function resolveApiUrl(rawUrl: string): string {
  if (!rawUrl || !rawUrl.startsWith('/api/')) return rawUrl;
  if (isFileProtocolRuntime()) {
    return `${getDesktopServerBaseUrl()}${rawUrl}`;
  }
  return rawUrl;
}

export function isNetworkFetchError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';
  return (
    name === 'TypeError' ||
    /failed to fetch|fetch error|networkerror|network request failed|load failed|err_connection|econnrefused|err_network/i.test(
      msg
    )
  );
}

export function formatFetchErrorMessageFa(err: unknown, fallbackFa: string): string {
  if (isNetworkFetchError(err)) {
    if (isFileProtocolRuntime()) {
      return `ارتباط با سرور محلی مهرگان (${getDesktopServerBaseUrl()}) برقرار نشد. در صورت نداشتن سرور محلی، عملیات در حالت آفلاین انجام می‌شود.`;
    }
    return 'ارتباط با سرور برنامه برقرار نشد (خطای شبکه/اتصال به سرور). لطفاً مطمئن شوید سرویس سرور مهرگان فعال است و اتصال اینترنت/شبکه برقرار می‌باشد.';
  }
  return err instanceof Error && err.message ? err.message : fallbackFa;
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const resolvedInput = typeof input === 'string' ? resolveApiUrl(rawUrl) : input;

  init = init || {};
  const headers = new Headers(init.headers || {});

  try {
    const token = localStorage.getItem('mehregan_session_token');
    if (token && /^[\x20-\x7E]+$/.test(token)) {
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!headers.has('X-Session-Token')) {
        headers.set('X-Session-Token', token);
      }
    }

    const csrfToken = localStorage.getItem('mehregan_csrf_token');
    if (csrfToken && /^[\x20-\x7E]+$/.test(csrfToken) && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  } catch {
    // ignore malformed localStorage header values
  }

  init.headers = headers;

  let response: Response;
  const method = (init.method || 'GET').toUpperCase();
  try {
    response = await window.fetch(resolvedInput, init);
  } catch (fetchErr) {
    if (
      isNetworkFetchError(fetchErr) &&
      rawUrl.startsWith('/api/') &&
      method === 'GET' &&
      !isFileProtocolRuntime()
    ) {
      await new Promise((r) => setTimeout(r, 400));
      response = await window.fetch(resolvedInput, init);
    } else {
      throw fetchErr;
    }
  }

  if (
    response.status === 401 &&
    rawUrl.startsWith('/api/') &&
    !rawUrl.includes('/api/auth/login') &&
    !rawUrl.includes('/api/foundation/overview')
  ) {
    localStorage.removeItem('mehregan_session_token');
    window.dispatchEvent(new CustomEvent('mehregan:unauthenticated'));
  }

  return response;
}

export function suppressHarmlessDevErrors(): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('unhandledrejection', (event) => {
    if (
      event.reason &&
      (event.reason.message?.includes('WebSocket') ||
        event.reason.stack?.includes('@vite/client') ||
        event.reason.message?.includes('closed without opened'))
    ) {
      event.preventDefault();
    }
  });

  window.addEventListener('error', (event) => {
    if (
      event.message?.includes('WebSocket') ||
      event.message?.includes('closed without opened')
    ) {
      event.preventDefault();
    }
  });
}

export function setupFetchInterceptor(): void {
  suppressHarmlessDevErrors();

  try {
    const originalFetch = window.fetch;
    if (!originalFetch) return;

    const customFetch = async function (input: RequestInfo | URL, init?: RequestInit) {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      let targetInput: RequestInfo | URL = input;

      if (typeof rawUrl === 'string' && rawUrl.startsWith('/api/')) {
        if (typeof input === 'string') {
          targetInput = resolveApiUrl(rawUrl);
        }
        init = init || {};
        const headers = new Headers(init.headers || {});

        try {
          const token = localStorage.getItem('mehregan_session_token');
          if (token && /^[\x20-\x7E]+$/.test(token)) {
            if (!headers.has('Authorization')) {
              headers.set('Authorization', `Bearer ${token}`);
            }
            if (!headers.has('X-Session-Token')) {
              headers.set('X-Session-Token', token);
            }
          }

          const csrfToken = localStorage.getItem('mehregan_csrf_token');
          if (csrfToken && /^[\x20-\x7E]+$/.test(csrfToken) && !headers.has('X-CSRF-Token')) {
            headers.set('X-CSRF-Token', csrfToken);
          }
        } catch {
          // ignore malformed localStorage header values
        }

        init.headers = headers;
      }

      const method = (init?.method || 'GET').toUpperCase();
      let response: Response;
      try {
        response = await originalFetch.call(window, targetInput, init);
      } catch (fetchErr: any) {
        const isTransientNetworkErr =
          fetchErr?.name === 'TypeError' &&
          typeof rawUrl === 'string' &&
          rawUrl.startsWith('/api/') &&
          method === 'GET' &&
          !isFileProtocolRuntime();
        if (isTransientNetworkErr) {
          await new Promise((r) => setTimeout(r, 400));
          response = await originalFetch.call(window, targetInput, init);
        } else {
          throw fetchErr;
        }
      }

      if (
        response.status === 401 &&
        typeof rawUrl === 'string' &&
        rawUrl.startsWith('/api/') &&
        !rawUrl.includes('/api/auth/login') &&
        !rawUrl.includes('/api/foundation/overview')
      ) {
        localStorage.removeItem('mehregan_session_token');
        window.dispatchEvent(new CustomEvent('mehregan:unauthenticated'));
      }

      return response;
    };

    // Safely attempt to override window.fetch without throwing if getter-only
    try {
      Object.defineProperty(window, 'fetch', {
        value: customFetch,
        writable: true,
        configurable: true,
      });
    } catch {
      try {
        Object.defineProperty(Window.prototype, 'fetch', {
          value: customFetch,
          writable: true,
          configurable: true,
        });
      } catch {
        console.warn('[Mehregan] window.fetch is read-only in this environment.');
      }
    }
  } catch (err) {
    console.warn('[Mehregan] Could not setup fetch interceptor:', err);
  }
}
