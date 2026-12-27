import { INestApplication } from '@nestjs/common';
import {
  ReminderPriority,
  SubscriptionFrequency,
  TransactionStatus,
  TransactionType,
} from '@balance/shared';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SubscriptionsService } from '../src/modules/subscriptions/subscriptions.service.js';
import { createTestApp, registerUser, resetDatabase, uniqueEmail } from './helpers.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('Phase 3 planning integration', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let subscriptionsService: SubscriptionsService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    subscriptionsService = app.get(SubscriptionsService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createWorkspaceFixture() {
    const owner = await registerUser(app, { email: uniqueEmail('owner'), name: 'Luca' });
    const workspaces = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .expect(200);
    const workspaceId = workspaces.body[0].id as string;
    const auth = { Authorization: `Bearer ${owner.body.accessToken}` };

    const account = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/accounts`)
      .set(auth)
      .send({ name: 'Conto', type: 'CHECKING', initialBalanceCents: 250_000 })
      .expect(201);

    const categories = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/categories?kind=EXPENSE`)
      .set(auth)
      .expect(200);
    const groceries = categories.body.find(
      (category: { name: string }) => category.name === 'Alimentari',
    );

    return {
      owner,
      auth,
      workspaceId,
      accountId: account.body.id as string,
      categoryId: groceries.id as string,
    };
  }

  it('creates subscriptions, confirms occurrences idempotently, and processes due jobs', async () => {
    const { auth, workspaceId, accountId, categoryId, owner } = await createWorkspaceFixture();

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions`)
      .set(auth)
      .send({
        name: 'Invalid custom',
        amountCents: 1000,
        frequency: SubscriptionFrequency.CUSTOM,
        startDate: '2026-12-01',
      })
      .expect(400);

    const created = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions`)
      .set(auth)
      .send({
        name: 'Netflix',
        amountCents: 1200,
        frequency: SubscriptionFrequency.WEEKLY,
        accountId,
        categoryId,
        paidByUserId: owner.body.user.id,
        startDate: '2026-12-01',
        nextRenewalDate: '2026-12-20',
        autoCreateTransaction: false,
      })
      .expect(201);

    expect(created.body.monthlyEquivalentCents).toBe(5200);
    expect(created.body.annualEquivalentCents).toBe(62_400);

    const listed = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/subscriptions?isActive=true`)
      .set(auth)
      .expect(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.summary.activeCount).toBe(1);
    expect(listed.body.summary.monthlyTotalCents).toBe(5200);

    await subscriptionsService.processDueSubscriptions(new Date('2026-12-27T08:00:00.000Z'));
    await subscriptionsService.processDueSubscriptions(new Date('2026-12-27T08:00:00.000Z'));

    const planned = await prisma.transaction.findMany({
      where: { subscriptionId: created.body.id },
    });
    expect(planned).toHaveLength(1);
    expect(planned[0]?.status).toBe(TransactionStatus.PLANNED);

    const firstConfirm = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions/${created.body.id}/confirm`)
      .set(auth)
      .send({ occurrenceDate: '2026-12-20' })
      .expect(201);
    expect(firstConfirm.body.status).toBe(TransactionStatus.CONFIRMED);
    expect(firstConfirm.body.type).toBe(TransactionType.EXPENSE);

    const secondConfirm = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions/${created.body.id}/confirm`)
      .set(auth)
      .send({ occurrenceDate: '2026-12-20' })
      .expect(201);
    expect(secondConfirm.body.id).toBe(firstConfirm.body.id);

    const afterConfirm = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/subscriptions/${created.body.id}`)
      .set(auth)
      .expect(200);
    expect(afterConfirm.body.nextRenewalDate).toBe('2026-12-27T00:00:00.000Z');

    const auto = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions`)
      .set(auth)
      .send({
        name: 'Gym',
        amountCents: 3000,
        frequency: SubscriptionFrequency.MONTHLY,
        accountId,
        startDate: '2026-11-15',
        nextRenewalDate: '2026-12-15',
        autoCreateTransaction: true,
      })
      .expect(201);

    await subscriptionsService.processDueSubscriptions(new Date('2026-12-27T08:00:00.000Z'));
    await subscriptionsService.processDueSubscriptions(new Date('2026-12-27T08:00:00.000Z'));

    const autoTx = await prisma.transaction.findMany({
      where: { subscriptionId: auto.body.id },
    });
    expect(autoTx).toHaveLength(1);
    expect(autoTx[0]?.status).toBe(TransactionStatus.CONFIRMED);

    const autoDetail = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/subscriptions/${auto.body.id}`)
      .set(auth)
      .expect(200);
    expect(autoDetail.body.nextRenewalDate).toBe('2027-01-15T00:00:00.000Z');

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/subscriptions/${created.body.id}`)
      .set(auth)
      .send({ name: 'Netflix Premium' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/subscriptions/${created.body.id}`)
      .set(auth)
      .expect(204);
  });

  it('filters reminders and toggles completion', async () => {
    const { auth, workspaceId, owner } = await createWorkspaceFixture();

    const openHigh = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/reminders`)
      .set(auth)
      .send({
        title: 'Affitto',
        dueAt: '2027-01-05T09:00:00.000Z',
        priority: ReminderPriority.HIGH,
        assignedToUserId: owner.body.user.id,
        amountCents: 80_000,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/reminders`)
      .set(auth)
      .send({
        title: 'Dentista',
        dueAt: '2027-02-01T09:00:00.000Z',
        priority: ReminderPriority.LOW,
      })
      .expect(201);

    const completed = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/reminders/${openHigh.body.id}/complete`)
      .set(auth)
      .send({ completed: true })
      .expect(201);
    expect(completed.body.completedAt).toBeTruthy();

    const openOnly = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/reminders?status=OPEN`)
      .set(auth)
      .expect(200);
    expect(openOnly.body).toHaveLength(1);
    expect(openOnly.body[0].title).toBe('Dentista');

    const completedOnly = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/reminders?status=COMPLETED`)
      .set(auth)
      .expect(200);
    expect(completedOnly.body).toHaveLength(1);

    const high = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/reminders?status=ALL&priority=HIGH`)
      .set(auth)
      .expect(200);
    expect(high.body).toHaveLength(1);

    const ranged = await request(app.getHttpServer())
      .get(
        `/api/v1/workspaces/${workspaceId}/reminders?from=2027-01-01T00:00:00.000Z&to=2027-01-31T23:59:59.000Z`,
      )
      .set(auth)
      .expect(200);
    expect(ranged.body).toHaveLength(1);
    expect(ranged.body[0].title).toBe('Affitto');

    const reopened = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/reminders/${openHigh.body.id}/complete`)
      .set(auth)
      .send({ completed: false })
      .expect(201);
    expect(reopened.body.completedAt).toBeNull();

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/reminders/${openHigh.body.id}`)
      .set(auth)
      .send({ title: 'Affitto gennaio' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/reminders/${openHigh.body.id}`)
      .set(auth)
      .expect(204);
  });

  it('computes budget spent, remaining, percentage, threshold, and status', async () => {
    const { auth, workspaceId, accountId, categoryId } = await createWorkspaceFixture();

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.EXPENSE,
        amountCents: 7_250,
        accountId,
        categoryId,
        description: 'Spesa',
        occurredAt: new Date().toISOString(),
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.TRANSFER,
        amountCents: 1_000,
        accountId,
        transferAccountId: (
          await request(app.getHttpServer())
            .post(`/api/v1/workspaces/${workspaceId}/accounts`)
            .set(auth)
            .send({ name: 'Cash', type: 'CASH', initialBalanceCents: 0 })
            .expect(201)
        ).body.id,
        description: 'Prelievo',
        occurredAt: new Date().toISOString(),
      })
      .expect(201);

    const budget = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/budgets`)
      .set(auth)
      .send({
        period: 'MONTHLY',
        amountCents: 10_000,
        categoryId,
      })
      .expect(201);

    expect(budget.body.alertThresholds).toEqual([50, 80, 100]);
    expect(budget.body.spentCents).toBe(7_250);
    expect(budget.body.remainingCents).toBe(2_750);
    expect(budget.body.percentageUsed).toBe(72.5);
    expect(budget.body.triggeredThreshold).toBe(50);
    expect(budget.body.status).toBe('WARNING');
    expect(budget.body.category.name).toBe('Alimentari');

    const listed = await request(app.getHttpServer())
      .get(
        `/api/v1/workspaces/${workspaceId}/budgets?period=MONTHLY&referenceDate=${encodeURIComponent(new Date().toISOString())}`,
      )
      .set(auth)
      .expect(200);
    expect(listed.body[0].spentCents).toBe(7_250);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/budgets/${budget.body.id}`)
      .set(auth)
      .send({ amountCents: 20_000 })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/budgets/${budget.body.id}`)
      .set(auth)
      .expect(204);
  });

  it('returns a deterministic forecast and rejects invalid month windows', async () => {
    const { auth, workspaceId, accountId, categoryId } = await createWorkspaceFixture();

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/forecast?months=13`)
      .set(auth)
      .expect(400);

    const lastMonth = new Date();
    lastMonth.setUTCDate(1);
    lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
    lastMonth.setUTCDate(10);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.INCOME,
        amountCents: 300_000,
        accountId,
        description: 'Stipendio mese scorso',
        occurredAt: lastMonth.toISOString(),
      })
      .expect(201);

    const lastMonthExpense = new Date(lastMonth);
    lastMonthExpense.setUTCDate(12);
    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.EXPENSE,
        amountCents: 42_000,
        accountId,
        categoryId,
        description: 'Spese mese scorso',
        occurredAt: lastMonthExpense.toISOString(),
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/subscriptions`)
      .set(auth)
      .send({
        name: 'Spotify',
        amountCents: 1_099,
        frequency: SubscriptionFrequency.MONTHLY,
        accountId,
        startDate: '2026-01-20',
        nextRenewalDate: '2027-01-20',
      })
      .expect(201);

    for (const months of [3, 6, 12]) {
      const forecast = await request(app.getHttpServer())
        .get(`/api/v1/workspaces/${workspaceId}/forecast?months=${months}`)
        .set(auth)
        .expect(200);

      expect(forecast.body.months).toBe(months);
      expect(forecast.body.points).toHaveLength(months);
      expect(forecast.body.currency).toBe('EUR');
      expect(forecast.body.currentBalanceCents).toBe(250_000 + 300_000 - 42_000);
      expect(forecast.body.points[0].startingBalanceCents).toBe(forecast.body.currentBalanceCents);
      expect(forecast.body.points[0].estimatedVariableIncomeCents).toBe(
        forecast.body.avgMonthlyVariableIncomeCents,
      );
      const first = forecast.body.points[0];
      expect(first.endingBalanceCents).toBe(
        first.startingBalanceCents +
          first.plannedIncomeCents +
          first.estimatedVariableIncomeCents -
          first.plannedExpenseCents -
          first.subscriptionsCents -
          first.estimatedVariableExpenseCents,
      );
    }

    const defaultForecast = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/forecast`)
      .set(auth)
      .expect(200);
    expect(defaultForecast.body.months).toBe(6);
  });
});
