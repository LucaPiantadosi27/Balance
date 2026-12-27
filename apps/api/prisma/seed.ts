import { PrismaPg } from '@prisma/adapter-pg';
import { WorkspaceRole, WorkspaceType } from '@balance/shared';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedDefaultCategories } from '../src/modules/workspaces/default-categories.js';

config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../../.env') });

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? '',
  }),
});

async function upsertUserWithPersonalWorkspace(input: {
  email: string;
  name: string;
  password: string;
}): Promise<void> {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: { name: input.name, passwordHash },
    create: {
      email: input.email,
      name: input.name,
      passwordHash,
    },
  });

  const existingPersonal = await prisma.workspace.findFirst({
    where: {
      createdById: user.id,
      type: WorkspaceType.PERSONAL,
    },
  });

  if (existingPersonal) {
    const categoryCount = await prisma.category.count({
      where: { workspaceId: existingPersonal.id },
    });
    if (categoryCount === 0) {
      await seedDefaultCategories(prisma, existingPersonal.id);
    }
    return;
  }

  await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: 'Personale',
        type: WorkspaceType.PERSONAL,
        currency: 'EUR',
        color: '#0F766E',
        icon: 'wallet',
        createdById: user.id,
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: WorkspaceRole.OWNER,
      },
    });

    await seedDefaultCategories(tx, workspace.id);
  });
}

async function main(): Promise<void> {
  await upsertUserWithPersonalWorkspace({
    email: 'luca@balance.local',
    name: 'Luca',
    password: 'Password123!',
  });
  await upsertUserWithPersonalWorkspace({
    email: 'gaia@balance.local',
    name: 'Gaia',
    password: 'Password123!',
  });
}

await main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
