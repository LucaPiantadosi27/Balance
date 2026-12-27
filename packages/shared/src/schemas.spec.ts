import { describe, expect, it } from 'vitest';
import { TransactionType, WorkspaceRole } from './enums.js';
import { amountCentsSchema, transactionTypeSchema, workspaceRoleSchema } from './schemas.js';

describe('shared schemas', () => {
  it('accepts SRS workspace roles and transaction types', () => {
    expect(workspaceRoleSchema.parse(WorkspaceRole.OWNER)).toBe('OWNER');
    expect(transactionTypeSchema.parse(TransactionType.TRANSFER)).toBe('TRANSFER');
  });

  it('rejects fractional cents', () => {
    expect(() => amountCentsSchema.parse(10.25)).toThrow();
  });
});
