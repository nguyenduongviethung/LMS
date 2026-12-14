import { UserIdentity } from "@shared/src/entity";
import { AccessRole, UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserRole } from "@shared/src/enums/user.enum";
import { prisma } from "@/database/client";

const rolePriority: UserClassRole[] = [
  UserClassRole.TEACHER,
  UserClassRole.TEACHER_ASSISTANT,
  UserClassRole.STUDENT,
];

export const isAdministrator = (user: UserIdentity) => user.accountRole === UserRole.ADMIN;

export async function getClassRolesForUser(userId: string, classId: string): Promise<UserClassRole[]> {
  const memberships = await prisma.userClass.findMany({
    where: {
      userId,
      classId,
      deletedAt: null,
      status: UserClassStatus.ACTIVE,
      user: { deletedAt: null },
      class: { deletedAt: null },
    },
    select: { role: true },
  });
  const roles = [...new Set(memberships.map(({ role }) => role))];
  if (roles.length > 0) return roles;

  const teachers = await prisma.userClass.findMany({
    where: {
      classId,
      role: UserClassRole.TEACHER,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { userId: true },
  });
  if (!teachers.length) return [];

  const assistantClasses = await prisma.userClass.findMany({
    where: {
      userId,
      role: UserClassRole.TEACHER_ASSISTANT,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { classId: true },
  });
  if (!assistantClasses.length) return [];

  const sharedTeacherMembership = await prisma.userClass.findFirst({
    where: {
      userId: { in: teachers.map(({ userId: teacherId }) => teacherId) },
      classId: { in: assistantClasses.map(({ classId: assistantClassId }) => assistantClassId) },
      role: UserClassRole.TEACHER,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
    },
    select: { userClassId: true },
  });
  return sharedTeacherMembership ? [UserClassRole.TEACHER_ASSISTANT] : [];
}

export async function getEffectiveClassRole(
  user: UserIdentity,
  classId: string,
): Promise<AccessRole | null> {
  if (isAdministrator(user)) return AccessRole.ADMIN;
  const roles = await getClassRolesForUser(user.userId, classId);
  return rolePriority.find(role => roles.includes(role)) ?? null;
}

export async function hasClassRole(
  userId: string,
  classId: string,
  role: UserClassRole,
): Promise<boolean> {
  return !!(await prisma.userClass.findFirst({
    where: {
      userId,
      classId,
      role,
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { userClassId: true },
  }));
}

export async function hasAnyClassRole(
  userId: string,
  roles: UserClassRole[],
): Promise<boolean> {
  return !!(await prisma.userClass.findFirst({
    where: {
      userId,
      role: { in: roles },
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { userClassId: true },
  }));
}
