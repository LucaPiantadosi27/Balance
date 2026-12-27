import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: {
            ping: async () => true,
          },
        },
      ],
    }).compile();

    controller = module.get(HealthController);
  });

  it('returns an ok payload', async () => {
    const previousUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('Balance API');
    expect(result.database).toBe('skipped');
    expect(result.timestamp).toBeTruthy();

    if (previousUrl) {
      process.env.DATABASE_URL = previousUrl;
    }
  });
});
