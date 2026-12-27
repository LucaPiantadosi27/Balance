import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../../.env') });

if (!process.env.DATABASE_URL) {
  console.log('DATABASE_URL is not set; skipping Prisma migrate deploy');
  process.exit(0);
}

execSync('pnpm exec prisma migrate deploy', {
  stdio: 'inherit',
  env: process.env,
});
