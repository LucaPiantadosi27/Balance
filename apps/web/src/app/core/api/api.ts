export const API_BASE = '/api/v1';

export function isApiUrl(url: string): boolean {
  return url.startsWith('/api') || url.includes('/api/');
}

export function isAuthBypassUrl(url: string): boolean {
  return (
    url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh')
  );
}

export function readApiErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') {
    return fallback;
  }

  const maybeHttp = error as { error?: unknown; message?: unknown };
  const payload = maybeHttp.error;

  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }

  if (payload && typeof payload === 'object') {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
    if (Array.isArray(message) && message.length > 0) {
      return message.filter((item) => typeof item === 'string').join(' ');
    }
  }

  if (typeof maybeHttp.message === 'string' && maybeHttp.message.trim()) {
    return maybeHttp.message;
  }

  return fallback;
}

export function unwrapList<T>(body: unknown, keys: string[] = ['items', 'data', 'workspaces']): T[] {
  if (Array.isArray(body)) {
    return body as T[];
  }

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    for (const key of keys) {
      const value = record[key];
      if (Array.isArray(value)) {
        return value as T[];
      }
    }
  }

  return [];
}
