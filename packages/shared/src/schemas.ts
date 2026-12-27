import { z } from 'zod';
import {
  AccountType,
  BudgetPeriod,
  CategoryKind,
  ReminderPriority,
  SplitShareType,
  SubscriptionFrequency,
  TransactionStatus,
  TransactionType,
  WorkspaceRole,
  WorkspaceType,
} from './enums.js';

export const workspaceTypeSchema = z.enum(WorkspaceType);
export const workspaceRoleSchema = z.enum(WorkspaceRole);
export const accountTypeSchema = z.enum(AccountType);
export const categoryKindSchema = z.enum(CategoryKind);
export const transactionTypeSchema = z.enum(TransactionType);
export const transactionStatusSchema = z.enum(TransactionStatus);
export const splitShareTypeSchema = z.enum(SplitShareType);
export const subscriptionFrequencySchema = z.enum(SubscriptionFrequency);
export const reminderPrioritySchema = z.enum(ReminderPriority);
export const budgetPeriodSchema = z.enum(BudgetPeriod);

export const currencyCodeSchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO 4217 code');

export const amountCentsSchema = z
  .number()
  .int('Amount must be an integer number of cents')
  .refine(Number.isSafeInteger, 'Amount exceeds the safe integer range');

export const positiveAmountCentsSchema = amountCentsSchema.refine(
  (value) => value > 0,
  'Amount must be greater than zero',
);
