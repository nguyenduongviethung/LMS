import { AccessRole } from "@shared/src/enums/userClass.enum";
import { ClassStatus } from "@shared/src/enums/class.enum";
import { prisma } from "@/database/client";

export async function isClosedClassForRole(classId: string, role: AccessRole | null): Promise<boolean> {
  if (!role || role === AccessRole.ADMIN) return false;
  const cls = await prisma.class.findFirst({
    where: { classId, deletedAt: null },
    select: { status: true },
  });
  return cls?.status === ClassStatus.CLOSED;
}

export async function getVisibleClassIdsForUser(userId: string): Promise<string[]> {
  const memberships = await prisma.userClass.findMany({
    where: {
      userId,
      deletedAt: null,
      status: "ACTIVE",
      role: { in: ["TEACHER", "TEACHER_ASSISTANT"] },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { classId: true, role: true },
  });
  const classIds = new Set(memberships.map(({ classId }) => classId));
  const assistantClassIds = memberships
    .filter(({ role }) => role === "TEACHER_ASSISTANT")
    .map(({ classId }) => classId);

  if (assistantClassIds.length) {
    const supervisedTeachers = await prisma.userClass.findMany({
      where: {
        classId: { in: assistantClassIds },
        role: "TEACHER",
        deletedAt: null,
        status: "ACTIVE",
      },
      select: { userId: true },
    });
    const teacherIds = [...new Set(supervisedTeachers.map(({ userId: teacherId }) => teacherId))];
    if (teacherIds.length) {
      const teacherClasses = await prisma.userClass.findMany({
        where: {
          userId: { in: teacherIds },
          role: "TEACHER",
          deletedAt: null,
          status: "ACTIVE",
          class: { status: "OPEN", deletedAt: null },
        },
        select: { classId: true },
      });
      for (const { classId } of teacherClasses) classIds.add(classId);
    }
  }

  return [...classIds];
}

export async function getClassDirectoryIdsForUser(userId: string): Promise<string[]> {
  const memberships = await prisma.userClass.findMany({
    where: {
      userId,
      deletedAt: null,
      status: "ACTIVE",
      class: { status: "OPEN", deletedAt: null },
    },
    select: { classId: true, role: true },
  });
  const classIds = new Set(memberships.map(({ classId }) => classId));
  const assistantClassIds = memberships
    .filter(({ role }) => role === "TEACHER_ASSISTANT")
    .map(({ classId }) => classId);

  if (!assistantClassIds.length) return [...classIds];

  const supervisedTeachers = await prisma.userClass.findMany({
    where: {
      classId: { in: assistantClassIds },
      role: "TEACHER",
      deletedAt: null,
      status: "ACTIVE",
      class: { status: "OPEN", deletedAt: null },
    },
    select: { userId: true },
  });
  const teacherIds = [...new Set(supervisedTeachers.map(({ userId: teacherId }) => teacherId))];
  if (!teacherIds.length) return [...classIds];

  const teacherClasses = await prisma.userClass.findMany({
    where: {
      userId: { in: teacherIds },
      role: "TEACHER",
      deletedAt: null,
      status: "ACTIVE",
      class: { status: "OPEN", deletedAt: null },
    },
    select: { classId: true },
  });
  for (const { classId } of teacherClasses) classIds.add(classId);
  return [...classIds];
}
