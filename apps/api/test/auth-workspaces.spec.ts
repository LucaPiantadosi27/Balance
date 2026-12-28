import { INestApplication } from '@nestjs/common';
import { DEFAULT_ITALIAN_CATEGORIES, WorkspaceRole } from '@balance/shared';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, registerUser, resetDatabase, uniqueEmail } from './helpers.js';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)('Auth and workspaces integration', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, creates a PERSONAL workspace with default categories, logs in, rotates refresh tokens, detects reuse, and logs out', async () => {
    const email = uniqueEmail('luca');
    const registered = await registerUser(app, { email, name: 'Luca' });

    expect(registered.body.accessToken).toBeTruthy();
    expect(registered.cookies.some((cookie) => cookie.startsWith('refresh_token='))).toBe(true);
    expect(registered.cookies.some((cookie) => cookie.includes('HttpOnly'))).toBe(true);

    const workspaces = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${registered.body.accessToken}`)
      .expect(200);

    expect(workspaces.body).toHaveLength(1);
    expect(workspaces.body[0].type).toBe('PERSONAL');
    expect(workspaces.body[0].role).toBe(WorkspaceRole.OWNER);

    const categories = await prisma.category.findMany({
      where: { workspaceId: workspaces.body[0].id },
    });
    expect(categories.map((category) => category.name).sort()).toEqual(
      DEFAULT_ITALIAN_CATEGORIES.map((category) => category.name).sort(),
    );

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);

    const loginCookies = login.headers['set-cookie'];
    const firstRefreshCookie = Array.isArray(loginCookies) ? loginCookies : [loginCookies];

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    expect(me.body.email).toBe(email);

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstRefreshCookie)
      .expect(200);
    expect(refreshed.body.accessToken).toBeTruthy();

    const rotatedCookies = refreshed.headers['set-cookie'];
    const secondRefreshCookie = Array.isArray(rotatedCookies) ? rotatedCookies : [rotatedCookies];
    expect(secondRefreshCookie[0]).not.toBe(firstRefreshCookie[0]);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstRefreshCookie)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', secondRefreshCookie)
      .expect(401);

    const loginAgain = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);
    const logoutCookies = loginAgain.headers['set-cookie'];

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', Array.isArray(logoutCookies) ? logoutCookies : [logoutCookies])
      .expect(204);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', Array.isArray(logoutCookies) ? logoutCookies : [logoutCookies])
      .expect(401);
  });

  it('creates a shared workspace, invites a second user, and enforces WorkspaceRoleGuard', async () => {
    const owner = await registerUser(app, { email: uniqueEmail('owner'), name: 'Owner' });
    const guest = await registerUser(app, { email: uniqueEmail('guest'), name: 'Guest' });
    const stranger = await registerUser(app, { email: uniqueEmail('stranger'), name: 'Stranger' });

    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .send({ name: 'Casa' })
      .expect(201);

    expect(created.body.type).toBe('SHARED');
    expect(created.body.role).toBe(WorkspaceRole.OWNER);

    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${created.body.id}/invitations`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .send({ role: WorkspaceRole.VIEWER })
      .expect(201);

    expect(invitation.body.inviteUrl).toContain(`/invite/${invitation.body.token}`);
    expect(invitation.body.inviteUrl).not.toContain(`/invites/${invitation.body.token}`);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/invitations/${invitation.body.token}/accept`)
      .set('Authorization', `Bearer ${guest.body.accessToken}`)
      .expect(200);

    const replay = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/invitations/${invitation.body.token}/accept`)
      .set('Authorization', `Bearer ${guest.body.accessToken}`)
      .expect(409);

    expect(replay.body.message).toBe('Invito già accettato');

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${created.body.id}`)
      .set('Authorization', `Bearer ${guest.body.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${created.body.id}`)
      .set('Authorization', `Bearer ${guest.body.accessToken}`)
      .send({ name: 'Nope' })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${created.body.id}`)
      .set('Authorization', `Bearer ${stranger.body.accessToken}`)
      .expect(403);

    const members = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${created.body.id}/members`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .expect(200);

    const ownerMember = members.body.find(
      (member: { userId: string }) => member.userId === owner.body.user.id,
    );
    expect(ownerMember).toBeTruthy();

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${created.body.id}/members/${ownerMember.id}`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${created.body.id}/members/${ownerMember.id}`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .send({ role: WorkspaceRole.ADMIN })
      .expect(409);
  });
});
