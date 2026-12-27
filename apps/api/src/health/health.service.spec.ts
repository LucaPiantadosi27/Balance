import { HealthService } from './health.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('HealthService', () => {
  it('marks the database up when ping succeeds', async () => {
    const previousUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://balance:balance@localhost:5432/balance';

    const prisma = { ping: async () => true } as unknown as PrismaService;
    const service = new HealthService(prisma);
    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('up');

    if (previousUrl) {
      process.env.DATABASE_URL = previousUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  });
});
