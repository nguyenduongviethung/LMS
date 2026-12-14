import type { UserResponse } from "../getUser/getUserResponse";

export class RefreshTokenResponse {
  accessToken!: string;
  user?: UserResponse;

  static from(entity: { accessToken: string; user?: UserResponse }): RefreshTokenResponse {
    return {
      accessToken: entity.accessToken,
      ...(entity.user ? {
        user: {
          userId: entity.user.userId, name: entity.user.name,
          ...(entity.user.email !== undefined ? { email: entity.user.email } : {}),
          ...(entity.user.phone !== undefined ? { phone: entity.user.phone } : {}),
          birthDate: entity.user.birthDate, studyPlace: entity.user.studyPlace, workPlace: entity.user.workPlace,
          role: entity.user.role, status: entity.user.status, createdAt: entity.user.createdAt,
          updatedAt: entity.user.updatedAt, deletedAt: entity.user.deletedAt,
        },
      } : {}),
    };
  }
}
