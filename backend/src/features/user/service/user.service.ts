import bcrypt from "bcrypt";
import { UserRepository } from "../repository/user.repository";
import { CreateUserRequest } from "@shared/src/dto/createUser/createUserRequest";
import { UpdateUserRequest } from "@shared/src/dto/updateUser/updateUserRequest";
import { UserIdentity, UserRecord } from "@shared/src/entity";
import { UserResponse } from "@shared/src/dto/getUser/getUserResponse";
import { UserRole } from "@shared/src/enums/user.enum";
import { NotFoundError } from "@/common/errors/NotFoundError";
import { BadRequestError } from "@/common/errors/BadRequestError";
import { UserStatus } from "@shared/src/enums/user.enum";

export const mapToUserResponse = (user: UserResponse): UserResponse => {
  return {
    userId: user.userId,
    name: user.name,
    birthDate: user.birthDate,
    studyPlace: user.studyPlace,
    workPlace: user.workPlace,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    deletedAt: user.deletedAt,
  };
};

const mapToUserDetailDTO = (user: UserRecord): UserResponse => {
  return {
    ...mapToUserResponse(user),
    email: user.email,
    phone: user.phone,
  };
};

export const UserService = {
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const passwordHash = await UserRepository.getPasswordHash(userId);
    if (!passwordHash || !(await bcrypt.compare(currentPassword, passwordHash))) {
      throw new BadRequestError("USER.CURRENT_PASSWORD_INCORRECT");
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await UserRepository.updatePassword(userId, hashedPassword);
  },
  async getUserRole(currentUser: UserIdentity): Promise<UserRole> {
    const user = await UserRepository.findById(currentUser.userId);
    if (!user) {
      throw new NotFoundError("USER.NOT_FOUND");
    }
    return user.role;
  },

  async getUsers(currentUser: UserIdentity): Promise<UserResponse[]> {
    const users = currentUser.role === UserRole.ADMIN
      ? await UserRepository.findAll()
      : [await UserRepository.findById(currentUser.userId)].filter((u): u is UserRecord => !!u);
    return users.map(user => currentUser.role === UserRole.ADMIN || user.userId === currentUser.userId
      ? mapToUserDetailDTO(user)
      : mapToUserResponse(user));
  },

  async getDetailUser(currentUser: UserIdentity, userId: string): Promise<UserResponse> {
    const user = await UserRepository.findById(userId);
    if (!user) {
      throw new NotFoundError("USER.NOT_FOUND");
    }
    return mapToUserDetailDTO(user);
  },

  async createUser(currentUser: UserIdentity, data: CreateUserRequest): Promise<UserResponse> {
    const hashed = await bcrypt.hash(data.password, 10);

    return mapToUserDetailDTO(await UserRepository.create({
      ...data,
      password: hashed
    }));
  },

  async updateUser(currentUser: UserIdentity, userId: string, data: UpdateUserRequest): Promise<UserResponse> {
    const { role, ...userData } = data;
    const existingUser = await UserRepository.findById(userId);
    if (!existingUser) throw new NotFoundError("USER.NOT_FOUND");
    if (existingUser.role === UserRole.ADMIN && role !== undefined && role !== UserRole.ADMIN) {
      throw new BadRequestError("USER.ADMIN_ROLE_CANNOT_BE_CHANGED");
    }
    return mapToUserDetailDTO(await UserRepository.update(userId, {
      ...userData,
      ...(currentUser.role === UserRole.ADMIN && role ? { role } : {}),
    }));
  },

  async updateStatus(currentUser: UserIdentity, userId: string, status: UserStatus): Promise<UserResponse> {
    if (currentUser.userId === userId) {
      throw new BadRequestError("ADMIN.SELF_SUSPEND_NOT_ALLOWED");
    }
    return mapToUserDetailDTO(await UserRepository.updateStatus(userId, status));
  },

  async deleteUser(currentUser: UserIdentity, userId: string): Promise<UserResponse> {
    return mapToUserDetailDTO(await UserRepository.delete(userId));
  }
};