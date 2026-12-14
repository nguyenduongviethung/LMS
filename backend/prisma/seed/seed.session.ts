import { prisma } from '../../src/database/client';

export async function seedSessions() {
  const now = new Date();
  const demoClassNames = Array.from({ length: 5 }, (_, index) => `Class ${index + 1}`);
  const classes = await prisma.class.findMany({
    where: { name: { in: demoClassNames }, deletedAt: null },
    orderBy: { name: 'asc' },
  });

  if (classes.length === 0) {
    console.warn('No classes found, skip seedSessions');
    return;
  }

  for (const cls of classes) {
    let sessionNumber = 0;
    for (let monthOffset = -2; monthOffset <= 0; monthOffset++) {
      const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
      const sessionDates = [3, 10, 17, 24];

      for (const [monthSessionIndex, day] of sessionDates.entries()) {
        sessionNumber++;
        const monthLabel = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
        const name = `${cls.name} - ${monthLabel} - Session ${monthSessionIndex + 1}`;
        const startTime = new Date(month.getFullYear(), month.getMonth(), day, 9);
        const description = `Session ${sessionNumber} learning activities for ${cls.name}`;
        let existing = await prisma.session.findFirst({
          where: { classId: cls.classId, name, deletedAt: null },
        });

        if (!existing && sessionNumber <= 2) {
          existing = await prisma.session.findFirst({
            where: {
              classId: cls.classId,
              name: `${cls.name} - Session ${sessionNumber}`,
              deletedAt: null,
            },
          });
        }

        if (existing) {
          await prisma.session.update({
            where: { sessionId: existing.sessionId },
            data: { name, description, startTime, duration: 90 },
          });
        } else {
          await prisma.session.create({
            data: {
              classId: cls.classId,
              name,
              description,
              startTime,
              duration: 90,
            },
          });
        }
      }
    }
  }

  console.log('Seeded 12 sessions per class across three months');
}
