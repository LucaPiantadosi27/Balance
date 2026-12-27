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

export const uuidSchema = z.string().uuid();

export const emailSchema = z
  .string()
  .trim()
  .email('Email must be valid')
  .max(320)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const personNameSchema = z.string().trim().min(1, 'Name is required').max(120);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: personNameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const userProfileSchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const authSessionSchema = z.object({
  accessToken: z.string().min(1),
  user: userProfileSchema,
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  currency: currencyCodeSchema.optional(),
  color: z.string().trim().min(1).max(32).optional(),
  icon: z.string().trim().min(1).max(64).optional(),
});

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    currency: currencyCodeSchema.optional(),
    color: z.string().trim().min(1).max(32).optional(),
    icon: z.string().trim().min(1).max(64).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const updateWorkspaceMemberSchema = z.object({
  role: workspaceRoleSchema,
});

export const createInvitationSchema = z.object({
  email: emailSchema.optional(),
  role: workspaceRoleSchema.optional(),
  expiresAt: z.string().datetime({ offset: true }).optional(),
});

export const workspaceSummarySchema = z.object({
  id: uuidSchema,
  name: z.string(),
  type: workspaceTypeSchema,
  currency: currencyCodeSchema,
  color: z.string(),
  icon: z.string(),
  role: workspaceRoleSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UserProfile = z.infer<typeof userProfileSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type UpdateWorkspaceMemberInput = z.infer<typeof updateWorkspaceMemberSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type WorkspaceSummary = z.infer<typeof workspaceSummarySchema>;
