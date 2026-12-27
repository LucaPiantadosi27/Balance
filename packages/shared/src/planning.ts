import { z } from 'zod';
import {
  BudgetPeriod,
  ReminderPriority,
  SubscriptionFrequency,
} from './enums.js';
import {
  amountCentsSchema,
  budgetPeriodSchema,
  currencyCodeSchema,
  positiveAmountCentsSchema,
  reminderPrioritySchema,
  subscriptionFrequencySchema,
  uuidSchema,
} from './schemas.js';
import { booleanQuerySchema, isoDateTimeSchema } from './contracts.js';

const isoDateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const isoDateSchema = z.union([isoDateTimeSchema, isoDateOnlySchema]);

export const listSubscriptionsQuerySchema = z.object({
  isActive: booleanQuerySchema,
});

const subscriptionFieldsSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  amountCents: positiveAmountCentsSchema,
  frequency: subscriptionFrequencySchema,
  intervalDays: z.number().int().min(1).optional().nullable(),
  accountId: uuidSchema.optional().nullable(),
  categoryId: uuidSchema.optional().nullable(),
  paidByUserId: uuidSchema.optional().nullable(),
  currency: currencyCodeSchema.optional(),
  startDate: isoDateSchema,
  nextRenewalDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional().nullable(),
  autoCreateTransaction: z.boolean().optional(),
  remindDaysBefore: z.number().int().min(0).max(365).optional(),
  isActive: z.boolean().optional(),
});

export const createSubscriptionSchema = subscriptionFieldsSchema.superRefine((value, ctx) => {
  if (value.frequency === SubscriptionFrequency.CUSTOM && (value.intervalDays == null || value.intervalDays < 1)) {
    ctx.addIssue({
      code: 'custom',
      path: ['intervalDays'],
      message: 'intervalDays is required and must be >= 1 when frequency is CUSTOM',
    });
  }
});

export const updateSubscriptionSchema = subscriptionFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const confirmSubscriptionSchema = z.object({
  occurrenceDate: isoDateSchema.optional(),
  accountId: uuidSchema.optional(),
});

export const reminderStatusFilterSchema = z.enum(['OPEN', 'COMPLETED', 'ALL']);

export const listRemindersQuerySchema = z.object({
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  status: reminderStatusFilterSchema.optional().default('ALL'),
  priority: reminderPrioritySchema.optional(),
  assignedToUserId: uuidSchema.optional(),
});

export const createReminderSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  dueAt: isoDateSchema,
  assignedToUserId: uuidSchema.optional().nullable(),
  priority: reminderPrioritySchema.optional(),
  amountCents: amountCentsSchema
    .refine((value) => value >= 0, 'amountCents must be >= 0')
    .optional()
    .nullable(),
  recurrenceRule: z.string().trim().max(200).optional().nullable(),
  remindBeforeMinutes: z.number().int().min(0).max(525_600).optional().nullable(),
});

export const updateReminderSchema = createReminderSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const completeReminderSchema = z.object({
  completed: z.boolean(),
});

export const listBudgetsQuerySchema = z.object({
  period: budgetPeriodSchema.optional(),
  referenceDate: isoDateSchema.optional(),
});

const alertThresholdsSchema = z
  .array(z.number().int().min(1).max(1000))
  .min(1)
  .max(10);

export const createBudgetSchema = z.object({
  period: budgetPeriodSchema,
  amountCents: positiveAmountCentsSchema,
  categoryId: uuidSchema.optional().nullable(),
  rollover: z.boolean().optional(),
  alertThresholds: alertThresholdsSchema.optional(),
  startsAt: isoDateSchema.optional(),
  endsAt: isoDateSchema.optional().nullable(),
});

export const updateBudgetSchema = createBudgetSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const forecastQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
});

export interface SubscriptionDto {
  id: string;
  workspaceId: string;
  accountId: string | null;
  categoryId: string | null;
  paidByUserId: string | null;
  name: string;
  amountCents: number;
  currency: string;
  frequency: SubscriptionFrequency;
  intervalDays: number | null;
  startDate: string;
  nextRenewalDate: string;
  endDate: string | null;
  autoCreateTransaction: boolean;
  remindDaysBefore: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  monthlyEquivalentCents: number;
  annualEquivalentCents: number;
}

export interface SubscriptionListSummaryDto {
  activeCount: number;
  monthlyTotalCents: number;
  annualTotalCents: number;
  currency: string;
}

export interface SubscriptionListResponse {
  items: SubscriptionDto[];
  summary: SubscriptionListSummaryDto;
}

export interface ReminderDto {
  id: string;
  workspaceId: string;
  assignedToUserId: string | null;
  title: string;
  description: string | null;
  dueAt: string;
  priority: ReminderPriority;
  amountCents: number | null;
  recurrenceRule: string | null;
  completedAt: string | null;
  remindBeforeMinutes: number | null;
  createdAt: string;
  updatedAt: string;
}

export type BudgetHealthStatus = 'OK' | 'WARNING' | 'EXCEEDED';

export interface BudgetCategoryRefDto {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface BudgetStatusDto {
  id: string;
  workspaceId: string;
  categoryId: string | null;
  period: BudgetPeriod;
  amountCents: number;
  rollover: boolean;
  alertThresholds: number[];
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: BudgetCategoryRefDto | null;
  spentCents: number;
  remainingCents: number;
  percentageUsed: number;
  triggeredThreshold: number | null;
  status: BudgetHealthStatus;
}

export interface ForecastPointDto {
  month: string;
  startingBalanceCents: number;
  plannedIncomeCents: number;
  plannedExpenseCents: number;
  subscriptionsCents: number;
  estimatedVariableIncomeCents: number;
  estimatedVariableExpenseCents: number;
  endingBalanceCents: number;
}

export interface ForecastResponse {
  currency: string;
  months: number;
  currentBalanceCents: number;
  avgMonthlyVariableIncomeCents: number;
  avgMonthlyVariableExpenseCents: number;
  points: ForecastPointDto[];
}

export type ListSubscriptionsQuery = z.infer<typeof listSubscriptionsQuerySchema>;
export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
export type ConfirmSubscriptionInput = z.infer<typeof confirmSubscriptionSchema>;
export type ListRemindersQuery = z.infer<typeof listRemindersQuerySchema>;
export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;
export type CompleteReminderInput = z.infer<typeof completeReminderSchema>;
export type ListBudgetsQuery = z.infer<typeof listBudgetsQuerySchema>;
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
export type ForecastQuery = z.infer<typeof forecastQuerySchema>;
export type ReminderStatusFilter = z.infer<typeof reminderStatusFilterSchema>;
