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

export function formatItalianMonth(iso: string): string {
  const date = iso.length === 7 ? new Date(`${iso}-01T12:00:00`) : new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' }).format(date);
}

export function isoToDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return `${todayIsoDate()}T09:00`;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function dateTimeLocalToIso(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }
  return date.toISOString();
}

export function daysUntil(iso: string, now = new Date()): number {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) {
    return 0;
  }
  const start = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const end = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((end - start) / 86_400_000);
}

export function monthStartIso(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1, 12, 0, 0)).toISOString();
}

export function yearStartIso(year: number): string {
  return new Date(Date.UTC(year, 0, 1, 12, 0, 0)).toISOString();
}
