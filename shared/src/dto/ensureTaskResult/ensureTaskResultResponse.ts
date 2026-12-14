import type { TaskResultWithStudentResponse } from "../getTaskResult/getTaskResultResponse";
import type { TaskResult } from "../../entity";
import type { UserResponse } from "../getUser/getUserResponse";

export class EnsureTaskResultResponse {
  static from(entities: Array<TaskResult & { userClass: { userClassId: string; user: UserResponse } }>, includeContact = false): TaskResultWithStudentResponse[] {
    return entities.map(entity => ({
      userClassId: entity.userClassId,
      sessionId: entity.sessionId,
      contentId: entity.contentId,
      score: entity.score,
      status: entity.status,
      reviews: entity.reviews,
      userClass: {
        userClassId: entity.userClass.userClassId,
        user: {
          userId: entity.userClass.user.userId,
          name: entity.userClass.user.name,
          ...(includeContact && entity.userClass.user.email !== undefined ? { email: entity.userClass.user.email } : {}),
          ...(includeContact && entity.userClass.user.phone !== undefined ? { phone: entity.userClass.user.phone } : {}),
          birthDate: entity.userClass.user.birthDate,
          studyPlace: entity.userClass.user.studyPlace,
          workPlace: entity.userClass.user.workPlace,
          role: entity.userClass.user.role,
          status: entity.userClass.user.status,
          createdAt: entity.userClass.user.createdAt,
          updatedAt: entity.userClass.user.updatedAt,
          deletedAt: entity.userClass.user.deletedAt,
        },
      },
    }));
  }
}
