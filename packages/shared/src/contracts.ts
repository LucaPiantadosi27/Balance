import { z } from 'zod';
import {
  AccountType,
  CategoryKind,
  SplitShareType,
  TransactionStatus,
  TransactionType,
} from './enums.js';
import {
  accountTypeSchema,
  amountCentsSchema,
  categoryKindSchema,
  currencyCodeSchema,
  positiveAmountCentsSchema,
  splitShareTypeSchema,
  transactionStatusSchema,
  transactionTypeSchema,
  uuidSchema,
} from './schemas.js';

export const isoDateTimeSchema = z.string().datetime({ offset: true });

export const booleanQuerySchema = z
  .union([z.boolean(), z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
  .optional()
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    return value === true || value === 'true' || value === '1';
  });

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a hex value like #10B981');

export const listAccountsQuerySchema = z.object({
  includeArchived: booleanQuerySchema,
});

export const createAccountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  type: accountTypeSchema,
  initialBalanceCents: amountCentsSchema.optional(),
  currency: currencyCodeSchema.optional(),
});

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    type: accountTypeSchema.optional(),
    initialBalanceCents: amountCentsSchema.optional(),
    isArchived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const listCategoriesQuerySchema = z.object({
  kind: categoryKindSchema.optional(),
  includeArchived: booleanQuerySchema,
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  kind: categoryKindSchema,
  parentId: uuidSchema.optional().nullable(),
  icon: z.string().trim().min(1).max(64).optional(),
  color: hexColorSchema.optional(),
});

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    parentId: uuidSchema.optional().nullable(),
    icon: z.string().trim().min(1).max(64).optional(),
    color: hexColorSchema.optional(),
    isArchived: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const transactionSplitInputSchema = z.object({
  userId: uuidSchema,
  shareType: splitShareTypeSchema,
  percentage: z.number().min(0).max(100).optional(),
  amountCents: amountCentsSchema.refine((value) => value >= 0, 'Split amount must be >= 0').optional(),
});

export const createTransactionSchema = z.object({
  type: transactionTypeSchema,
  amountCents: positiveAmountCentsSchema,
  accountId: uuidSchema,
  transferAccountId: uuidSchema.optional().nullable(),
  categoryId: uuidSchema.optional().nullable(),
  paidByUserId: uuidSchema.optional().nullable(),
  status: transactionStatusSchema.optional(),
  currency: currencyCodeSchema.optional(),
  description: z.string().trim().min(1, 'Description is required').max(200),
  notes: z.string().trim().max(2000).optional().nullable(),
  paymentMethod: z.string().trim().max(64).optional().nullable(),
  occurredAt: isoDateTimeSchema.optional(),
  splits: z.array(transactionSplitInputSchema).optional(),
});

export const updateTransactionSchema = z
  .object({
    type: transactionTypeSchema.optional(),
    amountCents: positiveAmountCentsSchema.optional(),
    accountId: uuidSchema.optional(),
    transferAccountId: uuidSchema.optional().nullable(),
    categoryId: uuidSchema.optional().nullable(),
    paidByUserId: uuidSchema.optional().nullable(),
    status: transactionStatusSchema.optional(),
    currency: currencyCodeSchema.optional(),
    description: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(2000).optional().nullable(),
    paymentMethod: z.string().trim().max(64).optional().nullable(),
    occurredAt: isoDateTimeSchema.optional(),
    splits: z.array(transactionSplitInputSchema).optional().nullable(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const listTransactionsQuerySchema = z.object({
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
  type: transactionTypeSchema.optional(),
  status: transactionStatusSchema.optional(),
  categoryId: uuidSchema.optional(),
  accountId: uuidSchema.optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const createSettlementSchema = z.object({
  fromUserId: uuidSchema,
  toUserId: uuidSchema,
  amountCents: positiveAmountCentsSchema,
  currency: currencyCodeSchema.optional(),
  note: z.string().trim().max(500).optional().nullable(),
  settledAt: isoDateTimeSchema.optional(),
});

export const dashboardQuerySchema = z.object({
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
});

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

export interface CategoryDto {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  isArchived: boolean;
}

export interface TransactionPartyDto {
  id: string;
  name: string;
  email: string;
}

export interface TransactionAccountRefDto {
  id: string;
  name: string;
  type: AccountType;
}

export interface TransactionCategoryRefDto {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
}

export interface TransactionSplitDto {
  id: string;
  transactionId: string;
  userId: string;
  shareType: SplitShareType;
  percentage: number | null;
  amountCents: number;
  user: TransactionPartyDto;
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
  account: TransactionAccountRefDto;
  transferAccount: TransactionAccountRefDto | null;
  category: TransactionCategoryRefDto | null;
  paidBy: TransactionPartyDto | null;
  splits: TransactionSplitDto[];
}

export interface TransactionListDto {
  items: TransactionDto[];
  total: number;
  page: number;
  pageSize: number;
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
  fromUser: TransactionPartyDto;
  toUser: TransactionPartyDto;
}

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

export interface WorkspaceBalancesDto {
  currency: string;
  members: BalanceMemberDto[];
  transfers: BalanceTransferDto[];
}

export interface DashboardKpisDto {
  totalBalanceCents: number;
  incomeCents: number;
  expenseCents: number;
  savingsCents: number;
}

export interface CashflowPointDto {
  period: string;
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
}

export interface ExpensesByCategoryDto {
  categoryId: string | null;
  name: string;
  color: string;
  icon: string;
  amountCents: number;
  percentage: number;
}

export interface DashboardSummaryDto {
  from: string;
  to: string;
  currency: string;
  kpis: DashboardKpisDto;
  cashflowSeries: CashflowPointDto[];
  expensesByCategory: ExpensesByCategoryDto[];
  recentTransactions: TransactionDto[];
}

export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type TransactionSplitInput = z.infer<typeof transactionSplitInputSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type CreateSettlementInput = z.infer<typeof createSettlementSchema>;
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
