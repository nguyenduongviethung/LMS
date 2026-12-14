import { TaskResultRepository } from "../repository/taskResult.repository";
import { TaskResultResponse } from "@shared/src/dto/getTaskResult/getTaskResultResponse";
import { UpdateTaskResultRequest } from "@shared/src/dto/updateTaskResult/updateTaskResultRequest";
import { NotFoundError } from "../../../common/errors/NotFoundError";

export const TaskResultService = {
  async ensureTaskResult(sessionId: string, contentId: string, userClassIds: string[]): Promise<TaskResultResponse[]> {
    return TaskResultRepository.ensureMany(sessionId, contentId, userClassIds);
  },

  async getSessionContentTaskResult(sessionId: string, contentId: string, activeMembersOnly = false): Promise<TaskResultResponse[]> {
    return TaskResultRepository.findByUserClassIdsSessionIdsAndContentIds({
      sessionIds: [sessionId],
      contentIds: [contentId],
      activeMembersOnly,
    });
  },

  async getUserClassSessionTaskResult(userClassId: string, sessionId: string): Promise<TaskResultResponse[]> {
    return TaskResultRepository.findByUserClassIdsSessionIdsAndContentIds({ userClassIds: [userClassId], sessionIds: [sessionId] });
  },

  async updateTaskResult(sessionId: string, contentId: string, userClassId: string, data: UpdateTaskResultRequest): Promise<TaskResultResponse> {
    await TaskResultRepository.upsert(sessionId, contentId, userClassId);
    return TaskResultRepository.updateTaskResult(sessionId, contentId, userClassId, data);
  },

  async deleteTaskResult(sessionId: string, contentId: string, userClassId: string): Promise<void> {
    await TaskResultRepository.deleteTaskResult(sessionId, contentId, userClassId);
  },

  async deleteTaskResultsByContent(sessionId: string, contentId: string): Promise<number> {
    return TaskResultRepository.deleteTaskResultsByContent(sessionId, contentId);
  }
}