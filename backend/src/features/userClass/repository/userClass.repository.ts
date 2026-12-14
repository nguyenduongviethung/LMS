import { Prisma } from "@prisma/client";
import { prisma } from "@/database/client";
import { userClassPublicSelect } from "./userClass.select";
import { CreateUserClassRequest } from "@shared/src/dto/createUserClass/createUserClassRequest";
import { UpdateUserClassRequest } from "@shared/src/dto/updateUserClass/updateUserClassRequest";
import { UserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import { withAssignedRole } from "../../user/repository/user.repository";

type SelectedUserClass = Prisma.UserClassGetPayload<{ select: typeof userClassPublicSelect }>;

const withAssignedUserRole = (userClass: SelectedUserClass): UserClassResponse => ({
  ...userClass,
  user: withAssignedRole(userClass.user),
});

export const UserClassRepository = {
  async findById(userClassId: string): Promise<UserClassResponse | null> {
    const userClass = await prisma.userClass.findFirst({
      where: {
        userClassId,
        deletedAt: null,
        user: { deletedAt: null },
        class: { deletedAt: null },
      },
      select: userClassPublicSelect,
    });
    return userClass ? withAssignedUserRole(userClass) : null;
  },

  async findByUserIdsAndClassIds(active: boolean, userIds?: string[], classIds?: string[]): Promise<UserClassResponse[]> {
    const memberships = await prisma.userClass.findMany({
      where: {
        ...(userIds && { userId: { in: userIds } }),
        ...(classIds && { classId: { in: classIds } }),
        ...(active ? { deletedAt: null } : {}),
        user: { deletedAt: null },
        class: { deletedAt: null },
      },
      select: userClassPublicSelect,
      orderBy: [{ createdAt: "asc" }, { userClassId: "asc" }],
    });
    return memberships.map(withAssignedUserRole);
  },

  async create(data: CreateUserClassRequest): Promise<UserClassResponse> {
    const membership = await prisma.userClass.create({
      data: {
        userId: data.userId,
        classId: data.classId,
        role: data.role,
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.enrolledAt !== undefined ? { enrolledAt: data.enrolledAt } : {}),
      },
      select: userClassPublicSelect,
    });
    return withAssignedUserRole(membership);
  },

  async update(userClassId: string, data: UpdateUserClassRequest): Promise<UserClassResponse> {
    const membership = await prisma.userClass.update({
      where: { userClassId },
      data: {
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.enrolledAt !== undefined ? { enrolledAt: data.enrolledAt } : {}),
        ...(data.deletedAt !== undefined ? { deletedAt: data.deletedAt } : {}),
      },
      select: userClassPublicSelect,
    });
    return withAssignedUserRole(membership);
  },

  async delete(userClassId: string): Promise<UserClassResponse> {
    const membership = await prisma.userClass.update({
      where: { userClassId },
      data: { deletedAt: new Date() },
      select: userClassPublicSelect,
    });
    return withAssignedUserRole(membership);
  },
};
