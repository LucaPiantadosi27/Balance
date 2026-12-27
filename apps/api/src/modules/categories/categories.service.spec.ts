import { BadRequestException } from '@nestjs/common';
import { CategoryKind } from '@balance/shared';
import { CategoriesService } from './categories.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('CategoriesService hierarchy', () => {
  it('rejects a circular parent assignment', async () => {
    const prisma = {
      category: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({
            id: 'child',
            workspaceId: 'ws-1',
            kind: CategoryKind.EXPENSE,
            parentId: null,
          })
          .mockResolvedValueOnce({
            id: 'parent',
            workspaceId: 'ws-1',
            kind: CategoryKind.EXPENSE,
          }),
        findUnique: vi.fn().mockResolvedValue({ parentId: 'child' }),
      },
    } as unknown as PrismaService;

    const service = new CategoriesService(prisma);

    await expect(
      service.update('ws-1', 'child', { parentId: 'parent' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
