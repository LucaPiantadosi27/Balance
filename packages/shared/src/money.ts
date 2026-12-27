export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

export function assertCents(value: number, label = 'amountCents'): asserts value is number {
  if (!Number.isInteger(value)) {
    throw new MoneyError(`${label} must be an integer number of cents`);
  }
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} exceeds the safe integer range`);
  }
}

/**
 * Convert a persisted BIGINT cent amount into a JSON-safe integer number.
 * API DTOs always expose cents as `number`, never as `bigint`.
 */
export function centsFromBigInt(value: bigint, label = 'amountCents'): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new MoneyError(`${label} exceeds the safe integer range`);
  }
  const cents = Number(value);
  assertCents(cents, label);
  return cents;
}

export function centsToBigInt(value: number, label = 'amountCents'): bigint {
  assertCents(value, label);
  return BigInt(value);
}

export function optionalCentsFromBigInt(
  value: bigint | null | undefined,
  label = 'amountCents',
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return centsFromBigInt(value, label);
}

export function addCents(left: number, right: number): number {
  assertCents(left, 'left');
  assertCents(right, 'right');
  const sum = left + right;
  assertCents(sum, 'sum');
  return sum;
}

export function subtractCents(left: number, right: number): number {
  return addCents(left, -right);
}

export function negateCents(value: number): number {
  assertCents(value);
  return value === 0 ? 0 : -value;
}

/**
 * Convert a major-unit decimal (e.g. 12.34 EUR) to integer cents.
 * Uses string parsing to avoid binary floating-point rounding.
 */
export function majorToCents(major: string | number): number {
  const raw = typeof major === 'number' ? major.toString() : major.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) {
    throw new MoneyError('Major amount must be a decimal with at most 2 fraction digits');
  }

  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart, fractionPart = ''] = unsigned.split('.');
  const cents = Number(wholePart) * 100 + Number(fractionPart.padEnd(2, '0'));
  assertCents(cents);
  return negative ? -cents : cents;
}

export function centsToMajor(amountCents: number): string {
  assertCents(amountCents);
  const negative = amountCents < 0;
  const absolute = Math.abs(amountCents);
  const whole = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function formatCents(amountCents: number, currency = 'EUR', locale = 'it-IT'): string {
  assertCents(amountCents);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amountCents / 100);
}

export interface EqualSplitShare {
  index: number;
  amountCents: number;
}

/**
 * Split an amount equally. Remainder cents go to the participant at
 * `remainderIndex` (the payer, or the first ordered participant).
 */
export function splitEqual(
  amountCents: number,
  participantCount: number,
  remainderIndex = 0,
): EqualSplitShare[] {
  assertCents(amountCents);
  if (!Number.isInteger(participantCount) || participantCount <= 0) {
    throw new MoneyError('participantCount must be a positive integer');
  }
  if (!Number.isInteger(remainderIndex) || remainderIndex < 0 || remainderIndex >= participantCount) {
    throw new MoneyError('remainderIndex must point to a participant');
  }

  const sign = amountCents < 0 ? -1 : 1;
  const absolute = Math.abs(amountCents);
  const base = Math.floor(absolute / participantCount);
  const remainder = absolute % participantCount;

  return Array.from({ length: participantCount }, (_, index) => ({
    index,
    amountCents: sign * (base + (index === remainderIndex ? remainder : 0)),
  }));
}

export function allocateByPercentages(
  amountCents: number,
  percentages: number[],
  remainderIndex = 0,
): number[] {
  assertCents(amountCents);
  if (percentages.length === 0) {
    throw new MoneyError('At least one percentage is required');
  }
  if (!Number.isInteger(remainderIndex) || remainderIndex < 0 || remainderIndex >= percentages.length) {
    throw new MoneyError('remainderIndex must point to a participant');
  }

  const totalPercentage = percentages.reduce((sum, value) => sum + value, 0);
  if (Math.abs(totalPercentage - 100) > 0.001) {
    throw new MoneyError('Percentages must sum to 100');
  }

  const shares = percentages.map((percentage) => Math.trunc((amountCents * percentage) / 100));
  const allocated = shares.reduce((sum, value) => sum + value, 0);
  shares[remainderIndex] = (shares[remainderIndex] ?? 0) + (amountCents - allocated);
  return shares;
}

export function assertSplitInvariant(transactionAmountCents: number, splitAmounts: number[]): void {
  assertCents(transactionAmountCents, 'transactionAmountCents');
  const total = splitAmounts.reduce((sum, amount) => addCents(sum, amount), 0);
  if (total !== transactionAmountCents) {
    throw new MoneyError(
      `Split amounts (${total}) must equal the transaction amount (${transactionAmountCents})`,
    );
  }
}
