import { DEFAULT_ITALIAN_CATEGORIES } from '@balance/shared';
import { seedDefaultCategories } from './default-categories.js';

describe('seedDefaultCategories', () => {
  it('writes the Italian preset for the workspace', async () => {
    const createMany = vi.fn(async () => ({ count: DEFAULT_ITALIAN_CATEGORIES.length }));

    await seedDefaultCategories({ category: { createMany } }, 'workspace-1');

    expect(createMany).toHaveBeenCalledTimes(1);
    const payload = createMany.mock.calls[0]?.[0] as {
      data: Array<{ workspaceId: string; name: string }>;
    };
    expect(payload.data).toHaveLength(DEFAULT_ITALIAN_CATEGORIES.length);
    expect(payload.data.every((row) => row.workspaceId === 'workspace-1')).toBe(true);
    expect(payload.data.map((row) => row.name)).toContain('Stipendio');
  });
});
