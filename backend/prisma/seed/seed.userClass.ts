import { prisma } from '../../src/database/client';
import { UserClassRole, UserClassStatus } from '@prisma/client';

export async function seedUserClasses() {
  const demoClassNames = Array.from({ length: 5 }, (_, index) => `Class ${index + 1}`);
  const classes = await prisma.class.findMany({
    where: { name: { in: demoClassNames }, deletedAt: null },
    orderBy: { name: 'asc' },
  });
  if (classes.length === 0) {
    console.warn('No classes found, skip seedUserClasses');
    return;
  }

  const [teachers, assistants, students] = await Promise.all([
    prisma.user.findMany({ where: { email: { in: Array.from({ length: 5 }, (_, i) => `teacher${i + 1}@lms.local`) }, deletedAt: null } }),
    prisma.user.findMany({ where: { email: { in: Array.from({ length: 5 }, (_, i) => `ta${i + 1}@lms.local`) }, deletedAt: null } }),
    prisma.user.findMany({ where: { email: { in: Array.from({ length: 20 }, (_, i) => `student${i + 1}@lms.local`) }, deletedAt: null } }),
  ]);

  if (!teachers.length || !assistants.length || !students.length) {
    console.warn('Missing seeded users for class roles');
    return;
  }

  let teacherIndex = 0;
  let assistantIndex = 0;
  let studentIndex = 0;

  for (const cls of classes) {
    const teacher = teachers[teacherIndex++ % teachers.length]!;
    await prisma.userClass.upsert({
      where: { userId_classId: { userId: teacher.userId, classId: cls.classId } },
      create: { userId: teacher.userId, classId: cls.classId, role: UserClassRole.TEACHER },
      update: { deletedAt: null, status: UserClassStatus.ACTIVE, role: UserClassRole.TEACHER }
    });

    const assistant = assistants[assistantIndex++ % assistants.length]!;
    await prisma.userClass.upsert({
      where: { userId_classId: { userId: assistant.userId, classId: cls.classId } },
      create: { userId: assistant.userId, classId: cls.classId, role: UserClassRole.TEACHER_ASSISTANT },
      update: { deletedAt: null, status: UserClassStatus.ACTIVE, role: UserClassRole.TEACHER_ASSISTANT }
    });

    for (let i = 0; i < Math.min(10, students.length); i++) {
      const student = students[studentIndex++ % students.length]!;
      await prisma.userClass.upsert({
        where: { userId_classId: { userId: student.userId, classId: cls.classId } },
        create: { userId: student.userId, classId: cls.classId, role: UserClassRole.STUDENT },
        update: { status: UserClassStatus.ACTIVE, deletedAt: null, role: UserClassRole.STUDENT }
      });
    }
  }

  console.log('Seed class relationships completed');
}
