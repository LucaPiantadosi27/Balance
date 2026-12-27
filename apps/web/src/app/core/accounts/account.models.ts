import { AccountType } from '@balance/shared';
import {
  asRecord,
  readBoolean,
  readCents,
  readNullableString,
  readString,
} from '../api/workspace-api';

export interface AccountDto {
  id: string;
  workspaceId: string;
  name: string;
  type: AccountType;
  initialBalanceCents: number;
  currentBalanceCents: number;
  currency: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  initialBalanceCents?: number;
  currency?: string;
}

export interface UpdateAccountRequest {
  name?: string;
  type?: AccountType;
  initialBalanceCents?: number;
  isArchived?: boolean;
}

const ACCOUNT_TYPES = new Set<string>(Object.values(AccountType));

export function normalizeAccount(payload: unknown): AccountDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const name = readString(record, 'name');
  const type = readString(record, 'type');
  if (!id || !name || !type || !ACCOUNT_TYPES.has(type)) {
    return null;
  }

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    name,
    type: type as AccountType,
    initialBalanceCents: readCents(record, 'initialBalanceCents'),
    currentBalanceCents: readCents(
      record,
      'currentBalanceCents',
      readCents(record, 'initialBalanceCents'),
    ),
    currency: readString(record, 'currency') ?? 'EUR',
    isArchived: readBoolean(record, 'isArchived'),
    createdAt: readString(record, 'createdAt') ?? '',
    updatedAt: readString(record, 'updatedAt') ?? readNullableString(record, 'createdAt') ?? '',
  };
}
