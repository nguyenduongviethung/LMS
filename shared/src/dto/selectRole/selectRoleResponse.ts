import type { UserResponse } from "../getUser/getUserResponse";

export class SelectRoleResponse {
  accessToken!: string;
  user!: UserResponse;

  static from(entity: { accessToken: string; user: UserResponse }): SelectRoleResponse {
    const user = entity.user;
    return {
      accessToken: entity.accessToken,
      user: {
        userId: user.userId, name: user.name,
        ...(user.email !== undefined ? { email: user.email } : {}),
        ...(user.phone !== undefined ? { phone: user.phone } : {}),
        birthDate: user.birthDate, studyPlace: user.studyPlace, workPlace: user.workPlace,
        role: user.role, status: user.status, createdAt: user.createdAt, updatedAt: user.updatedAt,
        deletedAt: user.deletedAt,
      },
    };
  }
}
