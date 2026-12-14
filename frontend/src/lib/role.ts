import type { UserClassRole } from "@shared/src/enums/userClass.enum";
import type { UserRole } from "@shared/src/enums/user.enum";

export const AccessRole = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  TEACHER_ASSISTANT: 'TEACHER_ASSISTANT',
  STUDENT: 'STUDENT',
} as const;

export type AccessRole = typeof AccessRole[keyof typeof AccessRole];

export interface AuthUser {
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  classRoles?: UserClassRole[];
}

export const isAdmin = (role?: UserRole | null) => role === "ADMIN";

export const classDetailPath = (role: AccessRole, classId: string | number) => {
  const prefix = {
    ADMIN: 'classes',
    TEACHER: 'teacher-classes',
    TEACHER_ASSISTANT: 'teacher-assistant-classes',
    STUDENT: 'student-classes',
  }[role];

  return `/${prefix}/${classId}`;
};

export const classResourcePath = (
  role: AccessRole,
  classId: string | number,
  resource: "sessions" | "teachers" | "assistants" | "students",
) => `${classDetailPath(role, classId)}/${resource}`;


