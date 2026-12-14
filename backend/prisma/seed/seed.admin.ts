import { UserRole, UserStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
import { prisma } from '../../src/database/client';

export async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || 'Admin';

  if (!email || !password) {
    throw new Error('Production seeding requires ADMIN_EMAIL and ADMIN_PASSWORD.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: {
      name,
      password: passwordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      deletedAt: null,
    },
    create: {
      email,
      name,
      password: passwordHash,
      phone: '',
      studyPlace: '',
      workPlace: '',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  console.log('Production admin seed completed');
}
