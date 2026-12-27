import { centsFromBigInt } from '@balance/shared';
import { serializeJsonSafe } from './bigint-serializer.interceptor.js';

describe('serializeJsonSafe', () => {
  it('converts bigint cents to JSON-safe numbers', () => {
    const payload = serializeJsonSafe({
      amountCents: 1250n,
      nested: [{ initialBalanceCents: 0n }],
    });

    expect(payload).toEqual({
      amountCents: 1250,
      nested: [{ initialBalanceCents: 0 }],
    });
    expect(JSON.stringify(payload)).toBe(
      '{"amountCents":1250,"nested":[{"initialBalanceCents":0}]}',
    );
    expect(centsFromBigInt(1250n)).toBe(1250);
  });
});
