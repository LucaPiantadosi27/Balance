import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  WorkspaceRole,
  WorkspaceType,
  type LoginInput,
  type RegisterInput,
  type UserProfile,
} from '@balance/shared';
import bcrypt from 'bcryptjs';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { seedDefaultCategories } from '../workspaces/default-categories.js';
import { parseTtlToMs } from './auth.cookies.js';
import { createRefreshTokenValue, hashToken } from './auth.tokens.js';

const PASSWORD_SALT_ROUNDS = 12;
const DEFAULT_REFRESH_TTL_MS = 7 * 86_400_000;

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  refreshTtlMs: number;
  user: UserProfile;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(input: RegisterInput): Promise<IssuedSession> {
    const passwordHash = await bcrypt.hash(input.password, PASSWORD_SALT_ROUNDS);

    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: input.email,
            passwordHash,
            name: input.name,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            name: 'Personale',
            type: WorkspaceType.PERSONAL,
            currency: 'EUR',
            color: '#0F766E',
            icon: 'wallet',
            createdById: created.id,
          },
        });

        await tx.workspaceMember.create({
          data: {
            workspaceId: workspace.id,
            userId: created.id,
            role: WorkspaceRole.OWNER,
          },
        });

        await seedDefaultCategories(tx, workspace.id);
        return created;
      });

      return this.issueSession(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issueSession(user);
  }

  async refresh(rawToken: string | undefined): Promise<IssuedSession> {
    if (!rawToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    const tokenHash = hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token expired');
    }

    const refreshToken = createRefreshTokenValue();
    const refreshTtlMs = this.refreshTtlMs();

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: hashToken(refreshToken),
          expiresAt: new Date(Date.now() + refreshTtlMs),
        },
      }),
    ]);

    return {
      accessToken: await this.signAccessToken(stored.user.id, stored.user.email),
      refreshToken,
      refreshTtlMs,
      user: this.toProfile(stored.user),
    };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) {
      return;
    }

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.toProfile(user);
  }

  private async issueSession(user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Promise<IssuedSession> {
    const refreshToken = createRefreshTokenValue();
    const refreshTtlMs = this.refreshTtlMs();

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlMs),
      },
    });

    return {
      accessToken: await this.signAccessToken(user.id, user.email),
      refreshToken,
      refreshTtlMs,
      user: this.toProfile(user),
    };
  }

  private async signAccessToken(userId: string, email: string): Promise<string> {
    return this.jwtService.signAsync({ sub: userId, email });
  }

  private refreshTtlMs(): number {
    return parseTtlToMs(process.env.JWT_REFRESH_TTL ?? '7d', DEFAULT_REFRESH_TTL_MS);
  }

  private toProfile(user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
