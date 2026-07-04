import { $fetch } from 'ofetch';

// Same-origin API client. Cookies ride along; the CSRF token is injected into
// unsafe requests once known (after login / me).
let csrfToken: string | null = null;
export function setCsrf(token: string | null) {
  csrfToken = token || null;
}

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface ApiError extends Error {
  status?: number;
  detail?: string;
}

async function request<T>(
  method: string,
  path: string,
  opts: { body?: unknown; query?: Record<string, string | number> } = {},
): Promise<T> {
  try {
    return await $fetch<T>('/api' + path, {
      method: method as any,
      credentials: 'include',
      body: opts.body as any,
      query: opts.query,
      headers: csrfToken && UNSAFE.has(method) ? { 'X-CSRF-Token': csrfToken } : {},
    });
  } catch (e: any) {
    const detail =
      e?.data?.data?.detail || e?.data?.message || e?.data?.statusMessage || 'Ошибка запроса';
    const err: ApiError = new Error(detail);
    err.status = e?.response?.status || e?.statusCode;
    err.detail = detail;
    throw err;
  }
}

export const api = {
  get: <T>(path: string, query?: Record<string, string | number>) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body: body ?? {} }),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
