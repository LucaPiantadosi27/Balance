import {
  SplitShareType,
  TransactionStatus,
  TransactionType,
} from '@balance/shared';
import {
  asRecord,
  readCents,
  readNullableString,
  readNumber,
  readString,
} from '../api/workspace-api';

export interface TransactionSplitDto {
  id: string;
  transactionId: string;
  userId: string;
  shareType: SplitShareType;
  percentage: number | null;
  amountCents: number;
}

export interface TransactionDto {
  id: string;
  workspaceId: string;
  accountId: string;
  transferAccountId: string | null;
  categoryId: string | null;
  createdById: string;
  paidByUserId: string | null;
  type: TransactionType;
  status: TransactionStatus;
  amountCents: number;
  currency: string;
  description: string;
  notes: string | null;
  paymentMethod: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  splits: TransactionSplitDto[];
}

export interface TransactionListResponse {
  items: TransactionDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TransactionSplitInput {
  userId: string;
  shareType: SplitShareType;
  percentage?: number;
  amountCents: number;
}

export interface CreateTransactionRequest {
  accountId: string;
  transferAccountId?: string | null;
  categoryId?: string | null;
  paidByUserId?: string | null;
  type: TransactionType;
  status?: TransactionStatus;
  amountCents: number;
  currency?: string;
  description: string;
  notes?: string | null;
  paymentMethod?: string | null;
  occurredAt: string;
  splits?: TransactionSplitInput[];
}

export type UpdateTransactionRequest = Partial<CreateTransactionRequest>;

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: TransactionType | '';
  status?: TransactionStatus | '';
  categoryId?: string;
  accountId?: string;
  search?: string;
  page: number;
  pageSize: number;
}

const TYPES = new Set<string>(Object.values(TransactionType));
const STATUSES = new Set<string>(Object.values(TransactionStatus));
const SHARE_TYPES = new Set<string>(Object.values(SplitShareType));

export function normalizeSplit(payload: unknown): TransactionSplitDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const userId = readString(record, 'userId');
  const shareType = readString(record, 'shareType');
  if (!userId || !shareType || !SHARE_TYPES.has(shareType)) {
    return null;
  }
  const percentageValue = record['percentage'];
  return {
    id: readString(record, 'id') ?? `${userId}-${shareType}`,
    transactionId: readString(record, 'transactionId') ?? '',
    userId,
    shareType: shareType as SplitShareType,
    percentage: typeof percentageValue === 'number' ? percentageValue : null,
    amountCents: readCents(record, 'amountCents'),
  };
}

export function normalizeTransaction(payload: unknown): TransactionDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }

  const id = readString(record, 'id');
  const accountId = readString(record, 'accountId');
  const type = readString(record, 'type');
  if (!id || !accountId || !type || !TYPES.has(type)) {
    return null;
  }

  const statusValue = readString(record, 'status') ?? TransactionStatus.CONFIRMED;
  const splitsRaw = record['splits'];
  const splits = Array.isArray(splitsRaw)
    ? splitsRaw
        .map((item) => normalizeSplit(item))
        .filter((item): item is TransactionSplitDto => item !== null)
    : [];

  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    accountId,
    transferAccountId: readNullableString(record, 'transferAccountId'),
    categoryId: readNullableString(record, 'categoryId'),
    createdById: readString(record, 'createdById') ?? '',
    paidByUserId: readNullableString(record, 'paidByUserId'),
    type: type as TransactionType,
    status: STATUSES.has(statusValue)
      ? (statusValue as TransactionStatus)
      : TransactionStatus.CONFIRMED,
    amountCents: readCents(record, 'amountCents'),
    currency: readString(record, 'currency') ?? 'EUR',
    description: readString(record, 'description') ?? '',
    notes: readNullableString(record, 'notes'),
    paymentMethod: readNullableString(record, 'paymentMethod'),
    occurredAt: readString(record, 'occurredAt') ?? '',
    createdAt: readString(record, 'createdAt') ?? '',
    updatedAt: readString(record, 'updatedAt') ?? '',
    splits,
  };
}

export function normalizeTransactionList(payload: unknown): TransactionListResponse {
  const record = asRecord(payload);
  const itemsSource = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record['items'])
      ? record['items']
      : [];
  const items = itemsSource
    .map((item) => normalizeTransaction(item))
    .filter((item): item is TransactionDto => item !== null);

  return {
    items,
    total: record ? readNumber(record, 'total', items.length) : items.length,
    page: record ? readNumber(record, 'page', 1) : 1,
    pageSize: record ? readNumber(record, 'pageSize', items.length || 25) : items.length || 25,
  };
}
