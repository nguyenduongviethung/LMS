import { prisma } from '../../../database/client';
import { UserRole } from '@shared/src/enums/user.enum';
import { UserClassRole } from '@shared/src/enums/userClass.enum';
import { userSelect } from './user.select';
import { UserIdentity, UserRecord } from "@shared/src/entity";
import { CreateUserRequest } from "@shared/src/dto/createUser/createUserRequest";
import { UpdateUserRequest } from "@shared/src/dto/updateUser/updateUserRequest";
import { Prisma } from '@prisma/client';

export type SelectedUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export const withAssignedRole = (user: SelectedUser): UserRecord => ({
  ...user,
  classRoles: [...new Set(user.userClasses.map(({ role }) => role))],
});

export const UserRepository = {
  async findByEmail(email: string): Promise<(UserIdentity & { password: string; status: UserRecord["status"] }) | null> {
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: userSelect,
    });
    return user ? ({
      userId: user.userId,
      role: user.role,
      accountRole: user.role,
      classRoles: [...new Set(user.userClasses.map(item => item.role))],
      name: user.name,
      email: user.email,
      password: user.password,
      status: user.status,
    }) : null;
  },

  async getStatus(userId: string): Promise<UserRecord["status"] | null> {
    const user = await prisma.user.findFirst({
      where: { userId, deletedAt: null },
      select: { status: true },
    });
    return user?.status ?? null;
  },

  async getUserRole(userId: string): Promise<UserRole | null> {
    const user = await prisma.user.findFirst({
      where: { userId, deletedAt: null },
      select: { role: true },
    });
    return user?.role ?? null;
  },

  async updateStatus(userId: string, status: UserRecord["status"]): Promise<UserRecord> {
    const user = await prisma.user.update({
      where: { userId },
      data: {
        status,
        ...(status === "SUSPENDED" ? { refreshToken: null } : {}),
      },
      select: userSelect,
    });
    return withAssignedRole(user);
  },

  async getClassRoles(userId: string): Promise<UserClassRole[]> {
    const memberships = await prisma.userClass.findMany({
      where: { userId, deletedAt: null, status: "ACTIVE" },
      select: { role: true },
    });
    return [...new Set(memberships.map(({ role }) => role))];
  },

  async getStoredRefreshToken(userId: string): Promise<string | null> {
    const user = await prisma.user.findUnique({
      where: { userId },
      select: { refreshToken: true },
    });
    return user?.refreshToken ?? null;
  },

  async findById(userId: string): Promise<UserRecord | null> {
    const user = await prisma.user.findFirst({
      where: {
        userId,
        deletedAt: null
      },
      select: userSelect,
    });
    return user ? withAssignedRole(user) : null;
  },

  async findAll(): Promise<UserRecord[]> {
    const users = await prisma.user.findMany({
      where: { deletedAt: null },
      select: userSelect,
      orderBy: { name: 'asc' }
    });
    return users.map(withAssignedRole);
  },

  async create(data: CreateUserRequest): Promise<UserRecord> {
    const created = await prisma.user.create({
      data: {
        ...data,
        role: data.role ?? UserRole.USER,
      },
    });
    const user = await prisma.user.findFirstOrThrow({ where: { userId: created.userId }, select: userSelect });
    return withAssignedRole(user);
  },

  async update(userId: string, data: UpdateUserRequest): Promise<UserRecord> {
    const { role, ...userData } = data;
    await prisma.user.update({
      data: { ...userData, ...(role !== undefined ? { role } : {}) },
      where: { userId },
    });
    const user = await prisma.user.findFirstOrThrow({ where: { userId }, select: userSelect });
    return withAssignedRole(user);
  },

  async getPasswordHash(userId: string): Promise<string | null> {
    const user = await prisma.user.findFirst({
      where: { userId, deletedAt: null },
      select: { password: true },
    });
    return user?.password ?? null;
  },

  async updatePassword(userId: string, password: string): Promise<void> {
    await prisma.user.update({
      where: { userId },
      data: { password, refreshToken: null },
    });
  },

  async findAvatar(userId: string): Promise<{ avatarKey: string; avatarContentType: string } | null> {
    const user = await prisma.user.findFirst({
      where: { userId, deletedAt: null, avatarKey: { not: null }, avatarContentType: { not: null } },
      select: { avatarKey: true, avatarContentType: true },
    });
    return user?.avatarKey && user.avatarContentType
      ? { avatarKey: user.avatarKey, avatarContentType: user.avatarContentType }
      : null;
  },

  async delete(userId: string): Promise<UserRecord> {
    const user = await prisma.user.update({
      data: { deletedAt: new Date() },
      where: { userId },
      select: userSelect
    });
    return withAssignedRole(user);
  },

  async storeRefreshToken(userId: string, token: string): Promise<UserRecord> {
    const user = await prisma.user.update({
      where: { userId: userId },
      data: { refreshToken: token },
      select: userSelect
    });
    return withAssignedRole(user);
  },

  async rotateRefreshToken(userId: string, currentToken: string, nextToken: string): Promise<boolean> {
    const result = await prisma.user.updateMany({
      where: {
        userId,
        refreshToken: currentToken,
        status: "ACTIVE",
        deletedAt: null,
      },
      data: { refreshToken: nextToken },
    });
    return result.count === 1;
  },

  async deleteRefreshToken(userId: string): Promise<UserRecord> {
    const user = await prisma.user.update({
      where: { userId: userId },
      data: { refreshToken: null },
      select: userSelect
    });
    return withAssignedRole(user);
  },
};