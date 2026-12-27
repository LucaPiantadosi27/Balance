import { MoneyError, majorToCents } from '@balance/shared';

/** Parse an Italian or dotted major-unit amount into integer cents. */
export function parseMajorAmountToCents(raw: string): number {
  const normalized = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized) {
    throw new MoneyError('Inserisci un importo.');
  }
  return majorToCents(normalized);
}

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateInputToIso(date: string): string {
  return new Date(`${date}T12:00:00`).toISOString();
}

export function isoToDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return todayIsoDate();
  }
  return todayIsoDate(date);
}

export function formatItalianDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatItalianDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
