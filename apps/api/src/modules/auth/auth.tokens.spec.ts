import { hashToken, createInvitationToken, createRefreshTokenValue } from './auth.tokens.js';
import { parseTtlToMs } from './auth.cookies.js';

describe('auth token helpers', () => {
  it('hashes refresh tokens deterministically without storing the raw value', () => {
    const token = createRefreshTokenValue();
    expect(hashToken(token)).toHaveLength(64);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(token);
  });

  it('creates unique invitation tokens', () => {
    expect(createInvitationToken()).not.toBe(createInvitationToken());
  });

  it('parses JWT TTL strings', () => {
    expect(parseTtlToMs('15m', 0)).toBe(900_000);
    expect(parseTtlToMs('7d', 0)).toBe(604_800_000);
  });
});
