import { UserRole } from "./user.enum";

export const UserClassRole = {
  STUDENT: 'STUDENT',
  TEACHER: 'TEACHER',
  TEACHER_ASSISTANT: 'TEACHER_ASSISTANT',
} as const;

export type UserClassRole = typeof UserClassRole[keyof typeof UserClassRole];

export const UserClassStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;

export type UserClassStatus = typeof UserClassStatus[keyof typeof UserClassStatus];

export const AccessRole = {
  ADMIN: UserRole.ADMIN,
  ...UserClassRole,
} as const;

export type AccessRole = typeof AccessRole[keyof typeof AccessRole];
