export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  user: AuthUser;
}

export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

export function normalizeUser(payload: unknown): AuthUser | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const nested = record['user'];
  const source =
    nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : record;

  const id = source['id'];
  const email = source['email'];
  const name = source['name'];
  if (typeof id !== 'string' || typeof email !== 'string' || typeof name !== 'string') {
    return null;
  }

  const avatarUrl = source['avatarUrl'];
  return {
    id,
    email,
    name,
    avatarUrl: typeof avatarUrl === 'string' ? avatarUrl : null,
  };
}

export function readAccessToken(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const record = payload as Record<string, unknown>;
  const token = record['accessToken'] ?? record['access_token'];
  return typeof token === 'string' && token.length > 0 ? token : null;
}
