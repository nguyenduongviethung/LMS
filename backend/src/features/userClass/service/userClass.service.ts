import { UserClassRepository } from "../repository/userClass.repository";
import { CreateUserClassRequest } from "@shared/src/dto/createUserClass/createUserClassRequest";
import { UpdateUserClassRequest } from "@shared/src/dto/updateUserClass/updateUserClassRequest";
import { UserClassResponse } from "@shared/src/dto/getUserClass/getUserClassResponse";
import { NotFoundError } from "@/common/errors/NotFoundError";

export const UserClassService = {
  async getByUserId(active: boolean, userId: string): Promise<UserClassResponse[]> {
    return UserClassRepository.findByUserIdsAndClassIds(active, [userId], undefined);
  },

  async getByClassId(active: boolean, classId: string): Promise<UserClassResponse[]> {
    return UserClassRepository.findByUserIdsAndClassIds(active, undefined, [classId]);
  },

  async getByIdRaw(userClassId: string) {
    const result = await UserClassRepository.findById(userClassId);
    if (!result) {
      throw new NotFoundError("USER_CLASS.NOT_FOUND");
    }
    return result;
  },

  async getById(userClassId: string): Promise<UserClassResponse> {
    const result = await UserClassRepository.findById(userClassId);
    if (!result) {
      throw new NotFoundError("USER_CLASS.NOT_FOUND");
    }
    return result;
  },

  async createUserClass(data: CreateUserClassRequest) {
    return UserClassRepository.create(data);
  },

  async updateUserClass(userClassId: string, data: UpdateUserClassRequest) {
    return UserClassRepository.update(userClassId, data);
  },

  async deleteUserClass(userClassId: string): Promise<UserClassResponse> {
    return UserClassRepository.delete(userClassId);
  }
};