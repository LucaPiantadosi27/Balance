import { ReminderPriority } from '@balance/shared';
import {
  asRecord,
  readNullableCents,
  readNullableString,
  readNumber,
  readString,
} from '../api/workspace-api';

export type ReminderStatusFilter = 'OPEN' | 'COMPLETED' | 'ALL';

export interface ReminderDto {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  dueAt: string;
  priority: ReminderPriority;
  amountCents: number | null;
  assignedToUserId: string | null;
  recurrenceRule: string | null;
  remindBeforeMinutes: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderFilters {
  from?: string;
  to?: string;
  status: ReminderStatusFilter;
  priority?: ReminderPriority | '';
  assignedToUserId?: string;
}

export interface CreateReminderRequest {
  title: string;
  description?: string | null;
  dueAt: string;
  priority: ReminderPriority;
  amountCents?: number | null;
  assignedToUserId?: string | null;
  recurrenceRule?: string | null;
  remindBeforeMinutes?: number | null;
}

export type UpdateReminderRequest = Partial<CreateReminderRequest>;

const PRIORITIES = new Set<string>(Object.values(ReminderPriority));

export function isReminderCompleted(reminder: ReminderDto): boolean {
  return reminder.completedAt !== null;
}

export function normalizeReminder(payload: unknown): ReminderDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const title = readString(record, 'title');
  const dueAt = readString(record, 'dueAt');
  const priority = readString(record, 'priority') ?? ReminderPriority.MEDIUM;
  if (!id || !title || !dueAt || !PRIORITIES.has(priority)) {
    return null;
  }

  const remindBefore = record['remindBeforeMinutes'];

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    title,
    description: readNullableString(record, 'description'),
    dueAt,
    priority: priority as ReminderPriority,
    amountCents: readNullableCents(record, 'amountCents'),
    assignedToUserId: readNullableString(record, 'assignedToUserId'),
    recurrenceRule: readNullableString(record, 'recurrenceRule'),
    remindBeforeMinutes:
      typeof remindBefore === 'number' && Number.isFinite(remindBefore)
        ? remindBefore
        : remindBefore === null
          ? null
          : readNumber(record, 'remindBeforeMinutes', Number.NaN) || null,
    completedAt: readNullableString(record, 'completedAt'),
    createdAt: readString(record, 'createdAt') ?? '',
    updatedAt: readString(record, 'updatedAt') ?? '',
  };
}

export function normalizeReminderList(payload: unknown): ReminderDto[] {
  const source = Array.isArray(payload)
    ? payload
    : asRecord(payload) && Array.isArray((payload as { items?: unknown }).items)
      ? ((payload as { items: unknown[] }).items)
      : [];
  return source
    .map((item) => normalizeReminder(item))
    .filter((item): item is ReminderDto => item !== null)
    .sort((left, right) => Date.parse(left.dueAt) - Date.parse(right.dueAt));
}
