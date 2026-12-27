import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/http/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "budgets",
      "reminders",
      "transaction_splits",
      "transactions",
      "subscriptions",
      "settlements",
      "categories",
      "accounts",
      "workspace_invitations",
      "workspace_members",
      "workspaces",
      "refresh_tokens",
      "users"
    RESTART IDENTITY CASCADE
  `);
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.random().toString(16).slice(2)}@balance.local`;
}

export async function registerUser(
  app: INestApplication<App>,
  input: { email: string; password?: string; name: string },
) {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({
      email: input.email,
      password: input.password ?? 'Password123!',
      name: input.name,
    })
    .expect(201);

  const cookies = response.headers['set-cookie'];
  return {
    body: response.body as {
      accessToken: string;
      user: { id: string; email: string; name: string };
    },
    cookies: Array.isArray(cookies) ? cookies : cookies ? [cookies] : [],
  };
}
