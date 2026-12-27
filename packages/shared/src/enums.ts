export const WorkspaceType = {
  PERSONAL: 'PERSONAL',
  SHARED: 'SHARED',
} as const;
export type WorkspaceType = (typeof WorkspaceType)[keyof typeof WorkspaceType];

export const WorkspaceRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  VIEWER: 'VIEWER',
} as const;
export type WorkspaceRole = (typeof WorkspaceRole)[keyof typeof WorkspaceRole];

export const AccountType = {
  CHECKING: 'CHECKING',
  CARD: 'CARD',
  CASH: 'CASH',
  SAVINGS: 'SAVINGS',
  OTHER: 'OTHER',
} as const;
export type AccountType = (typeof AccountType)[keyof typeof AccountType];

export const CategoryKind = {
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE',
} as const;
export type CategoryKind = (typeof CategoryKind)[keyof typeof CategoryKind];

export const TransactionType = {
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE',
  TRANSFER: 'TRANSFER',
} as const;
export type TransactionType = (typeof TransactionType)[keyof typeof TransactionType];

export const TransactionStatus = {
  CONFIRMED: 'CONFIRMED',
  PLANNED: 'PLANNED',
  CANCELLED: 'CANCELLED',
} as const;
export type TransactionStatus = (typeof TransactionStatus)[keyof typeof TransactionStatus];

export const SplitShareType = {
  EQUAL: 'EQUAL',
  PERCENTAGE: 'PERCENTAGE',
  EXACT: 'EXACT',
} as const;
export type SplitShareType = (typeof SplitShareType)[keyof typeof SplitShareType];

export const SubscriptionFrequency = {
  WEEKLY: 'WEEKLY',
  MONTHLY: 'MONTHLY',
  QUARTERLY: 'QUARTERLY',
  YEARLY: 'YEARLY',
  CUSTOM: 'CUSTOM',
} as const;
export type SubscriptionFrequency =
  (typeof SubscriptionFrequency)[keyof typeof SubscriptionFrequency];

export const ReminderPriority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
} as const;
export type ReminderPriority = (typeof ReminderPriority)[keyof typeof ReminderPriority];

export const BudgetPeriod = {
  MONTHLY: 'MONTHLY',
  YEARLY: 'YEARLY',
} as const;
export type BudgetPeriod = (typeof BudgetPeriod)[keyof typeof BudgetPeriod];

export const DEFAULT_CURRENCY = 'EUR';
export const APP_NAME = 'Balance';
