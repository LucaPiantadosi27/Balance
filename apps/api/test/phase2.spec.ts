import { INestApplication } from '@nestjs/common';
import { SplitShareType, TransactionType, WorkspaceRole } from '@balance/shared';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, registerUser, resetDatabase, uniqueEmail } from './helpers.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('Phase 2 finance integration', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createSharedWorkspace() {
    const owner = await registerUser(app, { email: uniqueEmail('owner'), name: 'Luca' });
    const member = await registerUser(app, { email: uniqueEmail('member'), name: 'Gaia' });
    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .send({ name: 'Casa' })
      .expect(201);

    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${created.body.id}/invitations`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .send({ role: WorkspaceRole.MEMBER })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/invitations/${invitation.body.token}/accept`)
      .set('Authorization', `Bearer ${member.body.accessToken}`)
      .expect(200);

    return { owner, member, workspaceId: created.body.id as string };
  }

  it('rejects malformed workspace and resource UUIDs with 400', async () => {
    const user = await registerUser(app, { email: uniqueEmail('uuid'), name: 'Uuid' });

    await request(app.getHttpServer())
      .get('/api/v1/workspaces/not-a-uuid/accounts')
      .set('Authorization', `Bearer ${user.body.accessToken}`)
      .expect(400);

    const workspaces = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${user.body.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaces.body[0].id}/accounts/not-a-uuid`)
      .set('Authorization', `Bearer ${user.body.accessToken}`)
      .expect(400);
  });

  it('blocks invitations on PERSONAL workspaces', async () => {
    const user = await registerUser(app, { email: uniqueEmail('personal'), name: 'Personal' });
    const workspaces = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${user.body.accessToken}`)
      .expect(200);

    const blocked = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaces.body[0].id}/invitations`)
      .set('Authorization', `Bearer ${user.body.accessToken}`)
      .send({ role: WorkspaceRole.MEMBER })
      .expect(400);

    expect(blocked.body.message).toBe('Gli inviti non sono consentiti sui workspace PERSONALI');
  });

  it('creates accounts, computes transfer balances, splits expenses, and simplifies debts', async () => {
    const { owner, member, workspaceId } = await createSharedWorkspace();
    const auth = { Authorization: `Bearer ${owner.body.accessToken}` };

    const checking = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/accounts`)
      .set(auth)
      .send({ name: 'Conto', type: 'CHECKING', initialBalanceCents: 10_000 })
      .expect(201);

    const cash = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/accounts`)
      .set(auth)
      .send({ name: 'Contanti', type: 'CASH', initialBalanceCents: 0 })
      .expect(201);

    const categories = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/categories?kind=EXPENSE`)
      .set(auth)
      .expect(200);
    const groceries = categories.body.find((category: { name: string }) => category.name === 'Alimentari');
    expect(groceries).toBeTruthy();

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.INCOME,
        amountCents: 5_000,
        accountId: checking.body.id,
        description: 'Rimborso',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.TRANSFER,
        amountCents: 2_000,
        accountId: checking.body.id,
        transferAccountId: cash.body.id,
        description: 'Prelievo',
      })
      .expect(201);

    const expense = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.EXPENSE,
        amountCents: 101,
        accountId: checking.body.id,
        categoryId: groceries.id,
        description: 'Spesa condivisa',
        splits: [
          { userId: owner.body.user.id, shareType: SplitShareType.EQUAL },
          { userId: member.body.user.id, shareType: SplitShareType.EQUAL },
        ],
      })
      .expect(201);

    expect(expense.body.splits).toHaveLength(2);
    expect(
      expense.body.splits.reduce(
        (sum: number, split: { amountCents: number }) => sum + split.amountCents,
        0,
      ),
    ).toBe(101);
    expect(
      expense.body.splits.find((split: { userId: string }) => split.userId === owner.body.user.id)
        .amountCents,
    ).toBe(51);

    const checkingDetail = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/accounts/${checking.body.id}`)
      .set(auth)
      .expect(200);
    expect(checkingDetail.body.currentBalanceCents).toBe(10_000 + 5_000 - 2_000 - 101);

    const cashDetail = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/accounts/${cash.body.id}`)
      .set(auth)
      .expect(200);
    expect(cashDetail.body.currentBalanceCents).toBe(2_000);

    const listed = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/transactions?page=1&pageSize=25`)
      .set(auth)
      .expect(200);
    expect(listed.body.pageSize).toBe(25);
    expect(listed.body.total).toBe(3);
    expect(listed.body.items[0].account).toBeTruthy();

    const balances = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/balances`)
      .set(auth)
      .expect(200);
    const ownerBalance = balances.body.members.find(
      (entry: { userId: string }) => entry.userId === owner.body.user.id,
    );
    const memberBalance = balances.body.members.find(
      (entry: { userId: string }) => entry.userId === member.body.user.id,
    );
    expect(ownerBalance.netBalanceCents).toBe(50);
    expect(memberBalance.netBalanceCents).toBe(-50);
    expect(balances.body.transfers).toEqual([
      expect.objectContaining({
        fromUserId: member.body.user.id,
        toUserId: owner.body.user.id,
        amountCents: 50,
      }),
    ]);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/settlements`)
      .set('Authorization', `Bearer ${member.body.accessToken}`)
      .send({
        fromUserId: member.body.user.id,
        toUserId: owner.body.user.id,
        amountCents: 50,
      })
      .expect(201);

    const settled = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/balances`)
      .set(auth)
      .expect(200);
    expect(
      settled.body.members.every((entry: { netBalanceCents: number }) => entry.netBalanceCents === 0),
    ).toBe(true);

    const dashboard = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/dashboard`)
      .set(auth)
      .expect(200);
    expect(dashboard.body.kpis.incomeCents).toBe(5_000);
    expect(dashboard.body.kpis.expenseCents).toBe(101);
    expect(dashboard.body.kpis.savingsCents).toBe(4_899);
    expect(dashboard.body.kpis.totalBalanceCents).toBe(10_000 + 5_000 - 101);
    expect(dashboard.body.recentTransactions.length).toBeGreaterThan(0);
    expect(dashboard.body.cashflowSeries.length).toBeGreaterThan(0);
    expect(dashboard.body.expensesByCategory[0].name).toBe('Alimentari');
  });

  it('archives referenced accounts and categories instead of deleting them', async () => {
    const { owner, workspaceId } = await createSharedWorkspace();
    const auth = { Authorization: `Bearer ${owner.body.accessToken}` };

    const account = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/accounts`)
      .set(auth)
      .send({ name: 'Carta', type: 'CARD', initialBalanceCents: 0 })
      .expect(201);

    const category = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/categories`)
      .set(auth)
      .send({ name: 'Extra', kind: 'EXPENSE' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/transactions`)
      .set(auth)
      .send({
        type: TransactionType.EXPENSE,
        amountCents: 500,
        accountId: account.body.id,
        categoryId: category.body.id,
        description: 'Caffe',
      })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/accounts/${account.body.id}`)
      .set(auth)
      .expect(204);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/categories/${category.body.id}`)
      .set(auth)
      .expect(204);

    const archivedAccount = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/accounts/${account.body.id}`)
      .set(auth)
      .expect(200);
    expect(archivedAccount.body.isArchived).toBe(true);

    const visibleCategories = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/categories`)
      .set(auth)
      .expect(200);
    expect(visibleCategories.body.some((entry: { id: string }) => entry.id === category.body.id)).toBe(
      false,
    );
  });
});
