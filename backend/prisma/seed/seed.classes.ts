import { ClassStatus } from '@prisma/client';
import { prisma } from '../../src/database/client';

export async function seedClasses() {

  const classes = Array.from({ length: 5 }, (_, i) => ({
    name: `Class ${i + 1}`,
    description: `Description Class ${i + 1}`,
    defaultTuition: 100000,
    status: i === 4 ? ClassStatus.CLOSED : ClassStatus.OPEN,
  }));

  for (const cls of classes) {
    const existing = await prisma.class.findFirst({
      where: {
        name: cls.name,
        deletedAt: null,
      },
    });

    if (existing) {
      await prisma.class.update({ where: { classId: existing.classId }, data: cls });
    } else {
      await prisma.class.create({ data: cls });
    }
  }

  console.log('Seed classes completed');
}
