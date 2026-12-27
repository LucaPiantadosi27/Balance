import { PrismaPg } from '@prisma/adapter-pg';
import {
  AccountType,
  BudgetPeriod,
  ReminderPriority,
  SplitShareType,
  SubscriptionFrequency,
  TransactionStatus,
  TransactionType,
  WorkspaceRole,
  WorkspaceType,
} from '@balance/shared';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedDefaultCategories } from '../src/modules/workspaces/default-categories.js';

config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../../.env') });

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? '',
  }),
});

async function upsertUserWithPersonalWorkspace(input: {
  email: string;
  name: string;
  password: string;
}): Promise<{ id: string }> {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: { name: input.name, passwordHash },
    create: {
      email: input.email,
      name: input.name,
      passwordHash,
    },
  });

  const existingPersonal = await prisma.workspace.findFirst({
    where: {
      createdById: user.id,
      type: WorkspaceType.PERSONAL,
    },
  });

  if (existingPersonal) {
    const categoryCount = await prisma.category.count({
      where: { workspaceId: existingPersonal.id },
    });
    if (categoryCount === 0) {
      await seedDefaultCategories(prisma, existingPersonal.id);
    }
    return user;
  }

  await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: 'Personale',
        type: WorkspaceType.PERSONAL,
        currency: 'EUR',
        color: '#0F766E',
        icon: 'wallet',
        createdById: user.id,
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: WorkspaceRole.OWNER,
      },
    });

    await seedDefaultCategories(tx, workspace.id);
  });

  return user;
}

async function seedDemoSharedWorkspace(lucaId: string, gaiaId: string): Promise<void> {
  let workspace = await prisma.workspace.findFirst({
    where: {
      createdById: lucaId,
      type: WorkspaceType.SHARED,
      name: 'Casa',
    },
  });

  if (!workspace) {
    workspace = await prisma.$transaction(async (tx) => {
      const created = await tx.workspace.create({
        data: {
          name: 'Casa',
          type: WorkspaceType.SHARED,
          currency: 'EUR',
          color: '#1D4ED8',
          icon: 'users',
          createdById: lucaId,
        },
      });
      await tx.workspaceMember.createMany({
        data: [
          { workspaceId: created.id, userId: lucaId, role: WorkspaceRole.OWNER },
          { workspaceId: created.id, userId: gaiaId, role: WorkspaceRole.MEMBER },
        ],
      });
      await seedDefaultCategories(tx, created.id);
      return created;
    });
  } else {
    await prisma.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: lucaId } },
      update: { role: WorkspaceRole.OWNER },
      create: { workspaceId: workspace.id, userId: lucaId, role: WorkspaceRole.OWNER },
    });
    await prisma.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: gaiaId } },
      update: {},
      create: { workspaceId: workspace.id, userId: gaiaId, role: WorkspaceRole.MEMBER },
    });
    const categoryCount = await prisma.category.count({ where: { workspaceId: workspace.id } });
    if (categoryCount === 0) {
      await seedDefaultCategories(prisma, workspace.id);
    }
  }

  const checking = await upsertAccount(workspace.id, 'Conto corrente', AccountType.CHECKING, 250_000);
  const cash = await upsertAccount(workspace.id, 'Contanti', AccountType.CASH, 8_000);
  const groceries = await prisma.category.findFirst({
    where: { workspaceId: workspace.id, name: 'Alimentari' },
  });
  const salary = await prisma.category.findFirst({
    where: { workspaceId: workspace.id, name: 'Stipendio' },
  });

  const existingTransactions = await prisma.transaction.count({
    where: { workspaceId: workspace.id },
  });
  if (existingTransactions === 0) {
    const occurredAt = new Date();
    await prisma.transaction.create({
      data: {
        workspaceId: workspace.id,
        accountId: checking.id,
        categoryId: salary?.id,
        createdById: lucaId,
        type: TransactionType.INCOME,
        status: TransactionStatus.CONFIRMED,
        amountCents: 300_000n,
        currency: 'EUR',
        description: 'Stipendio Luca',
        occurredAt,
      },
    });

    await prisma.transaction.create({
      data: {
        workspaceId: workspace.id,
        accountId: checking.id,
        transferAccountId: cash.id,
        createdById: lucaId,
        type: TransactionType.TRANSFER,
        status: TransactionStatus.CONFIRMED,
        amountCents: 5_000n,
        currency: 'EUR',
        description: 'Prelievo contanti',
        occurredAt,
      },
    });

    const sharedExpense = await prisma.transaction.create({
      data: {
        workspaceId: workspace.id,
        accountId: checking.id,
        categoryId: groceries?.id,
        createdById: lucaId,
        paidByUserId: lucaId,
        type: TransactionType.EXPENSE,
        status: TransactionStatus.CONFIRMED,
        amountCents: 10_000n,
        currency: 'EUR',
        description: 'Spesa condivisa',
        occurredAt,
      },
    });

    await prisma.transactionSplit.createMany({
      data: [
        {
          transactionId: sharedExpense.id,
          userId: lucaId,
          shareType: SplitShareType.EQUAL,
          amountCents: 5_000n,
        },
        {
          transactionId: sharedExpense.id,
          userId: gaiaId,
          shareType: SplitShareType.EQUAL,
          amountCents: 5_000n,
        },
      ],
    });
  }

  const existingSettlements = await prisma.settlement.count({
    where: { workspaceId: workspace.id },
  });
  if (existingSettlements === 0) {
    await prisma.settlement.create({
      data: {
        workspaceId: workspace.id,
        fromUserId: gaiaId,
        toUserId: lucaId,
        amountCents: 2_000n,
        currency: 'EUR',
        note: 'Rimborso parziale',
        settledAt: new Date(),
        createdById: gaiaId,
      },
    });
  }

  const utilities = await prisma.category.findFirst({
    where: { workspaceId: workspace.id, name: 'Utenze' },
  });
  const leisure = await prisma.category.findFirst({
    where: { workspaceId: workspace.id, name: 'Tempo libero' },
  });
  const home = await prisma.category.findFirst({
    where: { workspaceId: workspace.id, name: 'Casa' },
  });

  await upsertSubscription({
    workspaceId: workspace.id,
    name: 'Netflix',
    accountId: checking.id,
    categoryId: leisure?.id ?? null,
    paidByUserId: lucaId,
    amountCents: 1_299,
    frequency: SubscriptionFrequency.MONTHLY,
    startDate: new Date('2026-01-05T00:00:00.000Z'),
    nextRenewalDate: new Date('2027-01-05T00:00:00.000Z'),
    autoCreateTransaction: false,
  });
  await upsertSubscription({
    workspaceId: workspace.id,
    name: 'Affitto',
    accountId: checking.id,
    categoryId: home?.id ?? null,
    paidByUserId: lucaId,
    amountCents: 80_000,
    frequency: SubscriptionFrequency.MONTHLY,
    startDate: new Date('2026-01-01T00:00:00.000Z'),
    nextRenewalDate: new Date('2027-01-01T00:00:00.000Z'),
    autoCreateTransaction: true,
  });
  await upsertSubscription({
    workspaceId: workspace.id,
    name: 'Assicurazione casa',
    accountId: checking.id,
    categoryId: utilities?.id ?? null,
    paidByUserId: lucaId,
    amountCents: 24_000,
    frequency: SubscriptionFrequency.YEARLY,
    startDate: new Date('2026-03-15T00:00:00.000Z'),
    nextRenewalDate: new Date('2027-03-15T00:00:00.000Z'),
    autoCreateTransaction: false,
  });

  await upsertReminder({
    workspaceId: workspace.id,
    title: 'Pagare affitto',
    assignedToUserId: lucaId,
    dueAt: new Date('2027-01-01T09:00:00.000Z'),
    priority: ReminderPriority.HIGH,
    amountCents: 80_000,
    remindBeforeMinutes: 1_440,
  });
  await upsertReminder({
    workspaceId: workspace.id,
    title: 'Rinnovare Netflix',
    assignedToUserId: gaiaId,
    dueAt: new Date('2027-01-05T09:00:00.000Z'),
    priority: ReminderPriority.MEDIUM,
    amountCents: 1_299,
    remindBeforeMinutes: 180,
  });

  await upsertBudget({
    workspaceId: workspace.id,
    categoryId: groceries?.id ?? null,
    period: BudgetPeriod.MONTHLY,
    amountCents: 40_000,
  });
  await upsertBudget({
    workspaceId: workspace.id,
    categoryId: null,
    period: BudgetPeriod.YEARLY,
    amountCents: 2_400_000,
  });
}

async function upsertSubscription(input: {
  workspaceId: string;
  name: string;
  accountId: string;
  categoryId: string | null;
  paidByUserId: string;
  amountCents: number;
  frequency: SubscriptionFrequency;
  startDate: Date;
  nextRenewalDate: Date;
  autoCreateTransaction: boolean;
}): Promise<void> {
  const existing = await prisma.subscription.findFirst({
    where: { workspaceId: input.workspaceId, name: input.name },
  });
  if (existing) {
    return;
  }
  await prisma.subscription.create({
    data: {
      workspaceId: input.workspaceId,
      accountId: input.accountId,
      categoryId: input.categoryId,
      paidByUserId: input.paidByUserId,
      name: input.name,
      amountCents: BigInt(input.amountCents),
      currency: 'EUR',
      frequency: input.frequency,
      startDate: input.startDate,
      nextRenewalDate: input.nextRenewalDate,
      autoCreateTransaction: input.autoCreateTransaction,
      remindDaysBefore: 3,
      isActive: true,
    },
  });
}

async function upsertReminder(input: {
  workspaceId: string;
  title: string;
  assignedToUserId: string;
  dueAt: Date;
  priority: ReminderPriority;
  amountCents: number;
  remindBeforeMinutes: number;
}): Promise<void> {
  const existing = await prisma.reminder.findFirst({
    where: { workspaceId: input.workspaceId, title: input.title },
  });
  if (existing) {
    return;
  }
  await prisma.reminder.create({
    data: {
      workspaceId: input.workspaceId,
      assignedToUserId: input.assignedToUserId,
      title: input.title,
      dueAt: input.dueAt,
      priority: input.priority,
      amountCents: BigInt(input.amountCents),
      remindBeforeMinutes: input.remindBeforeMinutes,
    },
  });
}

async function upsertBudget(input: {
  workspaceId: string;
  categoryId: string | null;
  period: BudgetPeriod;
  amountCents: number;
}): Promise<void> {
  const existing = await prisma.budget.findFirst({
    where: {
      workspaceId: input.workspaceId,
      categoryId: input.categoryId,
      period: input.period,
    },
  });
  if (existing) {
    return;
  }
  await prisma.budget.create({
    data: {
      workspaceId: input.workspaceId,
      categoryId: input.categoryId,
      period: input.period,
      amountCents: BigInt(input.amountCents),
      rollover: false,
      alertThresholds: [50, 80, 100],
      startsAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  });
}

async function upsertAccount(
  workspaceId: string,
  name: string,
  type: AccountType,
  initialBalanceCents: number,
) {
  const existing = await prisma.account.findFirst({
    where: { workspaceId, name },
  });
  if (existing) {
    return existing;
  }
  return prisma.account.create({
    data: {
      workspaceId,
      name,
      type,
      initialBalanceCents: BigInt(initialBalanceCents),
      currency: 'EUR',
    },
  });
}

async function main(): Promise<void> {
  const luca = await upsertUserWithPersonalWorkspace({
    email: 'luca@balance.local',
    name: 'Luca',
    password: 'Password123!',
  });
  const gaia = await upsertUserWithPersonalWorkspace({
    email: 'gaia@balance.local',
    name: 'Gaia',
    password: 'Password123!',
  });
  await seedDemoSharedWorkspace(luca.id, gaia.id);
}

await main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
