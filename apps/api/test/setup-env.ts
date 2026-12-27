import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../../.env') });

process.env.JWT_ACCESS_SECRET ??= 'change-me-access-secret-min-32-chars';
process.env.JWT_REFRESH_SECRET ??= 'change-me-refresh-secret-min-32-chars';
process.env.JWT_ACCESS_TTL ??= '15m';
process.env.JWT_REFRESH_TTL ??= '7d';
process.env.APP_URL ??= 'http://localhost:4200';
process.env.CORS_ORIGIN ??= 'http://localhost:4200';
process.env.NODE_ENV ??= 'test';
process.env.BULLMQ_ENABLED ??= 'false';
