import { describe, expect, it } from 'vitest';
import { DEFAULT_ITALIAN_CATEGORIES } from './categories.js';
import { TransactionType, WorkspaceRole } from './enums.js';
import { hasWorkspaceRole } from './roles.js';
import {
  amountCentsSchema,
  createWorkspaceSchema,
  loginSchema,
  registerSchema,
  transactionTypeSchema,
  workspaceRoleSchema,
} from './schemas.js';
import {
  createAccountSchema,
  createTransactionSchema,
  listTransactionsQuerySchema,
} from './contracts.js';
import {
  createSubscriptionSchema,
  forecastQuerySchema,
  listRemindersQuerySchema,
} from './planning.js';

describe('shared schemas', () => {
  it('accepts SRS workspace roles and transaction types', () => {
    expect(workspaceRoleSchema.parse(WorkspaceRole.OWNER)).toBe('OWNER');
    expect(transactionTypeSchema.parse(TransactionType.TRANSFER)).toBe('TRANSFER');
  });

  it('rejects fractional cents', () => {
    expect(() => amountCentsSchema.parse(10.25)).toThrow();
  });

  it('normalizes register and login emails', () => {
    expect(
      registerSchema.parse({
        email: '  Luca@Example.COM ',
        password: 'password1',
        name: 'Luca',
      }).email,
    ).toBe('luca@example.com');
    expect(loginSchema.parse({ email: 'Gaia@Example.COM', password: 'x' }).email).toBe(
      'gaia@example.com',
    );
  });

  it('requires a workspace name on create', () => {
    expect(createWorkspaceSchema.parse({ name: ' Casa ' }).name).toBe('Casa');
    expect(() => createWorkspaceSchema.parse({ name: '' })).toThrow();
  });

  it('parses Phase 2 account, transaction, and pagination contracts', () => {
    expect(
      createAccountSchema.parse({
        name: ' Conto ',
        type: 'CHECKING',
        initialBalanceCents: 0,
      }).name,
    ).toBe('Conto');
    expect(
      createTransactionSchema.parse({
        type: TransactionType.EXPENSE,
        amountCents: 1250,
        accountId: '11111111-1111-4111-8111-111111111111',
        description: 'Spesa',
      }).amountCents,
    ).toBe(1250);
    expect(listTransactionsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 25 });
  });

  it('parses Phase 3 subscription, reminder, and forecast contracts', () => {
    expect(
      createSubscriptionSchema.parse({
        name: 'Netflix',
        amountCents: 1299,
        frequency: 'MONTHLY',
        startDate: '2026-12-01',
      }).name,
    ).toBe('Netflix');
    expect(() =>
      createSubscriptionSchema.parse({
        name: 'Custom',
        amountCents: 500,
        frequency: 'CUSTOM',
        startDate: '2026-12-01',
      }),
    ).toThrow();
    expect(listRemindersQuerySchema.parse({}).status).toBe('ALL');
    expect(forecastQuerySchema.parse({}).months).toBe(6);
    expect(() => forecastQuerySchema.parse({ months: 13 })).toThrow();
  });
});

describe('workspace roles and default categories', () => {
  it('enforces VIEWER < MEMBER < ADMIN < OWNER', () => {
    expect(hasWorkspaceRole(WorkspaceRole.VIEWER, WorkspaceRole.MEMBER)).toBe(false);
    expect(hasWorkspaceRole(WorkspaceRole.MEMBER, WorkspaceRole.VIEWER)).toBe(true);
    expect(hasWorkspaceRole(WorkspaceRole.ADMIN, WorkspaceRole.ADMIN)).toBe(true);
    expect(hasWorkspaceRole(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)).toBe(true);
  });

  it('exposes the Italian default category preset', () => {
    expect(DEFAULT_ITALIAN_CATEGORIES.map((category) => category.name)).toEqual([
      'Casa',
      'Alimentari',
      'Trasporti',
      'Tempo libero',
      'Salute',
      'Utenze',
      'Stipendio',
      'Altro',
    ]);
  });
});
