import { asRecord, readCents, readNullableString, readString } from '../api/workspace-api';

export interface BalanceMemberDto {
  userId: string;
  name: string;
  paidCents: number;
  owedCents: number;
  settledOutCents: number;
  settledInCents: number;
  netBalanceCents: number;
}

export interface BalanceTransferDto {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  amountCents: number;
}

export interface BalancesDto {
  currency: string;
  members: BalanceMemberDto[];
  transfers: BalanceTransferDto[];
}

export interface SettlementDto {
  id: string;
  workspaceId: string;
  fromUserId: string;
  toUserId: string;
  amountCents: number;
  currency: string;
  note: string | null;
  settledAt: string;
  createdById: string;
  createdAt: string;
}

export interface CreateSettlementRequest {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
  currency?: string;
  note?: string | null;
  settledAt?: string;
}

export function normalizeBalanceMember(payload: unknown): BalanceMemberDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const userId = readString(record, 'userId');
  const name = readString(record, 'name');
  if (!userId || !name) {
    return null;
  }
  return {
    userId,
    name,
    paidCents: readCents(record, 'paidCents'),
    owedCents: readCents(record, 'owedCents'),
    settledOutCents: readCents(record, 'settledOutCents'),
    settledInCents: readCents(record, 'settledInCents'),
    netBalanceCents: readCents(record, 'netBalanceCents'),
  };
}

export function normalizeBalanceTransfer(payload: unknown): BalanceTransferDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const fromUserId = readString(record, 'fromUserId');
  const toUserId = readString(record, 'toUserId');
  if (!fromUserId || !toUserId) {
    return null;
  }
  return {
    fromUserId,
    fromUserName: readString(record, 'fromUserName') ?? 'Membro',
    toUserId,
    toUserName: readString(record, 'toUserName') ?? 'Membro',
    amountCents: readCents(record, 'amountCents'),
  };
}

export function normalizeBalances(payload: unknown): BalancesDto {
  const record = asRecord(payload);
  const membersRaw = record && Array.isArray(record['members']) ? record['members'] : [];
  const transfersRaw = record && Array.isArray(record['transfers']) ? record['transfers'] : [];
  return {
    currency: record ? (readString(record, 'currency') ?? 'EUR') : 'EUR',
    members: membersRaw
      .map((item) => normalizeBalanceMember(item))
      .filter((item): item is BalanceMemberDto => item !== null),
    transfers: transfersRaw
      .map((item) => normalizeBalanceTransfer(item))
      .filter((item): item is BalanceTransferDto => item !== null),
  };
}

export function normalizeSettlement(payload: unknown): SettlementDto | null {
  const record = asRecord(payload);
  if (!record) {
    return null;
  }
  const id = readString(record, 'id');
  const fromUserId = readString(record, 'fromUserId');
  const toUserId = readString(record, 'toUserId');
  if (!id || !fromUserId || !toUserId) {
    return null;
  }
  return {
    id,
    workspaceId: readString(record, 'workspaceId') ?? '',
    fromUserId,
    toUserId,
    amountCents: readCents(record, 'amountCents'),
    currency: readString(record, 'currency') ?? 'EUR',
    note: readNullableString(record, 'note'),
    settledAt: readString(record, 'settledAt') ?? '',
    createdById: readString(record, 'createdById') ?? '',
    createdAt: readString(record, 'createdAt') ?? '',
  };
}
