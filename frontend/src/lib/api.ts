const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: { path: string; message: string }[];

  constructor(status: number, code: string, message: string, details?: { path: string; message: string }[]) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/* Access and CSRF tokens live in module memory only (never localStorage). */
let accessToken: string | null = null;
let csrfToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function setSessionTokens(tokens: { accessToken: string; csrfToken: string } | null) {
  accessToken = tokens?.accessToken ?? null;
  csrfToken = tokens?.csrfToken ?? null;
}

export function clearSessionTokens() {
  accessToken = null;
  csrfToken = null;
}

export function hasSessionTokens() {
  return !!accessToken;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  timeoutMs?: number;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  headers?: Record<string, string>;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; total: number };
  warning?: string | null;
  error?: { code: string; message: string; details?: { path: string; message: string }[] };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rawRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (!options.skipAuth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (!options.skipAuth && csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
    });
  } catch (error) {
    const timeout = (error as Error)?.name === 'TimeoutError';
    throw new ApiRequestError(
      0,
      timeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      timeout ? 'The server took too long to respond.' : 'Cannot reach the server.',
    );
  }

  let envelope: Envelope<T> | null;
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    envelope = null;
  }

  if (!response.ok || !envelope?.success) {
    throw new ApiRequestError(
      response.status,
      envelope?.error?.code || 'HTTP_ERROR',
      envelope?.error?.message || `Request failed (${response.status})`,
      envelope?.error?.details,
    );
  }

  return envelope.data as T;
}

/** Rotate the refresh token. Single-flight across concurrent callers. */
export function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const data = await rawRequest<{ accessToken: string; csrfToken: string }>('/auth/refresh', {
          method: 'POST',
          skipAuth: true,
          skipRefresh: true,
          timeoutMs: 60_000,
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        setSessionTokens(data);
        return true;
      } catch (error) {
        if (error instanceof ApiRequestError) {
          if (error.code === 'CONFLICT' || error.status === 409) {
            await sleep(500);
            continue;
          }
          if (error.status === 401 || error.status === 403) {
            clearSessionTokens();
            return false;
          }
        }
        throw error;
      }
    }
    return false;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await rawRequest<T>(path, options);
  } catch (error) {
    const isAdminCall =
      !options.skipRefresh &&
      !path.startsWith('/auth/') &&
      accessToken !== null;
    if (isAdminCall && error instanceof ApiRequestError && error.status === 401) {
      const refreshed = await refreshSession().catch(() => false);
      if (refreshed) {
        return rawRequest<T>(path, options);
      }
      window.dispatchEvent(new Event('pk:session-expired'));
    }
    throw error;
  }
}

export const api = {
  get: <T>(path: string, options: RequestOptions = {}) => request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options: RequestOptions = {}) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};

export async function loginWithPassword(email: string, password: string) {
  const data = await rawRequest<{ accessToken: string; csrfToken: string; expiresIn: number }>(
    '/auth/login',
    {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
      skipRefresh: true,
      timeoutMs: 60_000,
    },
  );
  setSessionTokens(data);
  return data;
}

export async function logoutRequest() {
  try {
    await rawRequest('/auth/logout', {
      method: 'POST',
      skipAuth: true,
      skipRefresh: true,
      timeoutMs: 30_000,
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  } finally {
    clearSessionTokens();
  }
}

/** Download the JSON backup through an authenticated request. */
export async function downloadBackupFile(): Promise<void> {
  if (!accessToken) throw new ApiRequestError(401, 'UNAUTHORIZED', 'Not signed in');
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/admin/backup/export`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: 'include',
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Cannot reach the server.');
  }
  if (response.status === 401) {
    const refreshed = await refreshSession().catch(() => false);
    if (refreshed) return downloadBackupFile();
  }
  if (!response.ok) {
    throw new ApiRequestError(response.status, 'HTTP_ERROR', `Backup export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/* Public reads with a local stale fallback                            */
/* ------------------------------------------------------------------ */

const CACHE_PREFIX = 'pk-cache:v1:';
const PUBLIC_CACHE_ENABLED = typeof window !== 'undefined';

export async function fetchPublic<T>(path: string, timeoutMs = 12_000): Promise<T> {
  const cacheKey = `${CACHE_PREFIX}${path}`;
  try {
    const data = await rawRequest<T>(path, { skipAuth: true, timeoutMs });
    if (PUBLIC_CACHE_ENABLED) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data }));
      } catch {
        /* storage may be unavailable: ignore */
      }
    }
    return data;
  } catch (error) {
    if (error instanceof ApiRequestError && (error.status === 404 || error.status === 400)) {
      throw error;
    }
    if (PUBLIC_CACHE_ENABLED) {
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          return (JSON.parse(cached) as { data: T }).data;
        }
      } catch {
        /* ignore corrupt cache */
      }
    }
    throw error;
  }
}
