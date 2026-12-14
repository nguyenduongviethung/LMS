import { seedUsers } from './seed.users';
import { seedClasses } from './seed.classes';
import { seedUserClasses } from './seed.userClass';
import { seedSessions } from './seed.session';
import { seedContents } from './seed.contents';
import { seedAdmin } from './seed.admin';
import { seedLearningData } from './seed.learning-data';
import { prisma } from '../../src/database/client';

async function main() {
  const mode = process.env.SEED_MODE ?? 'production';
  if (mode === 'production') {
    await seedAdmin();
    return;
  }
  if (mode !== 'demo') {
    throw new Error(`Unsupported SEED_MODE "${mode}". Use "production" or "demo".`);
  }

  await seedUsers();
  await seedClasses();
  await seedUserClasses();
  await seedSessions();
  await seedContents();
  await seedLearningData();
}

main()
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
