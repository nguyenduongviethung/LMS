import { prisma } from "../../../database/client";
import { ClassRepository } from "../repository/class.repository";
import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { CreateClassRequest } from "@shared/src/dto/createClass/createClassRequest";
import { UpdateClassRequest } from "@shared/src/dto/updateClass/updateClassRequest";
import { UserIdentity } from "@shared/src/entity";
import { UserRole } from "@shared/src/enums/user.enum";
import { NotFoundError } from "../../../common/errors/NotFoundError";

export const ClassService = {
  async getAllowedClassIds(currentUser: UserIdentity): Promise<string[]> {
    if (currentUser.role === UserRole.ADMIN) return ClassRepository.findAllIds();

    const memberships = await prisma.userClass.findMany({
      where: { userId: currentUser.userId, deletedAt: null, user: { deletedAt: null }, class: { deletedAt: null } },
      select: { classId: true },
    });
    return [...new Set(memberships.map(({ classId }) => classId))];
  },

  async getByContentId(contentId: string): Promise<ClassResponse[]> {
    return ClassRepository.findByContentId(contentId);
  },

  async getClasses(currentUser: UserIdentity): Promise<ClassResponse[]> {
    return ClassRepository.findByIds(await this.getAllowedClassIds(currentUser));
  },

  async getById(classId: string): Promise<ClassResponse> {
    const cls = await ClassRepository.findById(classId);
    if (!cls) throw new NotFoundError("CLASS.NOT_FOUND");
    return cls;
  },

  async create(payload: CreateClassRequest): Promise<ClassResponse> {
    return ClassRepository.create(payload);
  },

  async update(classId: string, payload: UpdateClassRequest): Promise<ClassResponse> {
    return ClassRepository.update(classId, payload);
  },

  async delete(classId: string): Promise<ClassResponse> {
    return ClassRepository.delete(classId);
  },
};
