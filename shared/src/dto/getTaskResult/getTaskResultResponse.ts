import type { TaskResult } from "../../entity";
import type { UserResponse } from "../getUser/getUserResponse";

export interface TaskResultResponse {
  userClassId: string; sessionId: string; contentId: string; score: number | null;
  status: TaskResult["status"]; reviews: string;
}

export interface TaskResultWithStudentResponse extends TaskResultResponse {
  userClass: { userClassId: string; user: UserResponse };
}

export class GetTaskResultResponse implements TaskResultResponse {
  userClassId!: string; sessionId!: string; contentId!: string; score!: number | null;
  status!: TaskResult["status"]; reviews!: string;

  static from(entity: TaskResult): GetTaskResultResponse {
    return {
      userClassId: entity.userClassId, sessionId: entity.sessionId, contentId: entity.contentId,
      score: entity.score, status: entity.status, reviews: entity.reviews,
    };
  }
}
