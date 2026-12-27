import { Injectable } from '@nestjs/common';
import { APP_NAME } from '@balance/shared';
import { PrismaService } from '../prisma/prisma.service.js';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  database: 'up' | 'down' | 'skipped';
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthStatus> {
    let database: HealthStatus['database'] = 'skipped';

    if (process.env.DATABASE_URL) {
      try {
        database = (await this.prisma.ping()) ? 'up' : 'down';
      } catch {
        database = 'down';
      }
    }

    return {
      status: database === 'down' ? 'degraded' : 'ok',
      service: `${APP_NAME} API`,
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
