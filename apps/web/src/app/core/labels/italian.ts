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
} from '@balance/shared';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  [AccountType.CHECKING]: 'Conto corrente',
  [AccountType.SAVINGS]: 'Risparmio',
  [AccountType.CASH]: 'Contanti',
  [AccountType.CARD]: 'Carta di credito',
  [AccountType.OTHER]: 'Altro',
};

export const ACCOUNT_TYPE_ORDER: AccountType[] = [
  AccountType.CHECKING,
  AccountType.SAVINGS,
  AccountType.CASH,
  AccountType.CARD,
  AccountType.OTHER,
];

export const CATEGORY_KIND_LABELS: Record<CategoryKind, string> = {
  [CategoryKind.EXPENSE]: 'Uscita',
  [CategoryKind.INCOME]: 'Entrata',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  [TransactionType.EXPENSE]: 'Uscita',
  [TransactionType.INCOME]: 'Entrata',
  [TransactionType.TRANSFER]: 'Giroconto',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  [TransactionStatus.CONFIRMED]: 'Confermata',
  [TransactionStatus.PLANNED]: 'Pianificata',
  [TransactionStatus.CANCELLED]: 'Annullata',
};

export const SPLIT_SHARE_LABELS: Record<SplitShareType, string> = {
  [SplitShareType.EQUAL]: 'In parti uguali',
  [SplitShareType.PERCENTAGE]: 'Percentuale',
  [SplitShareType.EXACT]: 'Importo esatto',
};

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  [WorkspaceRole.OWNER]: 'Titolare',
  [WorkspaceRole.ADMIN]: 'Amministratore',
  [WorkspaceRole.MEMBER]: 'Membro',
  [WorkspaceRole.VIEWER]: 'Visualizzatore',
};

export const SUBSCRIPTION_FREQUENCY_LABELS: Record<SubscriptionFrequency, string> = {
  [SubscriptionFrequency.WEEKLY]: 'Settimanale',
  [SubscriptionFrequency.MONTHLY]: 'Mensile',
  [SubscriptionFrequency.QUARTERLY]: 'Trimestrale',
  [SubscriptionFrequency.YEARLY]: 'Annuale',
  [SubscriptionFrequency.CUSTOM]: 'Personalizzata',
};

export const SUBSCRIPTION_FREQUENCY_ORDER: SubscriptionFrequency[] = [
  SubscriptionFrequency.WEEKLY,
  SubscriptionFrequency.MONTHLY,
  SubscriptionFrequency.QUARTERLY,
  SubscriptionFrequency.YEARLY,
  SubscriptionFrequency.CUSTOM,
];

export const REMINDER_PRIORITY_LABELS: Record<ReminderPriority, string> = {
  [ReminderPriority.LOW]: 'Bassa',
  [ReminderPriority.MEDIUM]: 'Media',
  [ReminderPriority.HIGH]: 'Alta',
};

export const BUDGET_PERIOD_LABELS: Record<BudgetPeriod, string> = {
  [BudgetPeriod.MONTHLY]: 'Mensile',
  [BudgetPeriod.YEARLY]: 'Annuale',
};

export const BUDGET_STATUS_LABELS = {
  OK: 'OK',
  WARNING: 'Attenzione',
  EXCEEDED: 'Superato',
} as const;

export const CATEGORY_ICON_CHOICES = [
  'home',
  'shopping-cart',
  'car',
  'sparkles',
  'heart-pulse',
  'zap',
  'wallet',
  'ellipsis',
  'gift',
  'briefcase',
] as const;

export const CATEGORY_COLOR_CHOICES = [
  '#0F766E',
  '#CA8A04',
  '#2563EB',
  '#7C3AED',
  '#DC2626',
  '#EA580C',
  '#15803D',
  '#64748B',
] as const;
