import { DEFAULT_ITALIAN_CATEGORIES } from '@balance/shared';
import type { Prisma } from '../../generated/prisma/client.js';

type CategoryWriter = {
  category: {
    createMany: Prisma.TransactionClient['category']['createMany'];
  };
};

/** Insert the reusable Italian category preset for a newly created workspace. */
export async function seedDefaultCategories(
  db: CategoryWriter,
  workspaceId: string,
): Promise<void> {
  await db.category.createMany({
    data: DEFAULT_ITALIAN_CATEGORIES.map((category) => ({
      workspaceId,
      name: category.name,
      kind: category.kind,
      icon: category.icon,
      color: category.color,
    })),
  });
}
