import { prisma } from "../../../database/client";
import { TaskResultResponse } from "@shared/src/dto/getTaskResult/getTaskResultResponse";
import { UpdateTaskResultRequest } from "@shared/src/dto/updateTaskResult/updateTaskResultRequest";
import { taskResultPublicSelect } from "./taskResult.select";
import { TaskResultStatus } from "@shared/src/enums/taskResult.enum";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { UserStatus } from "@shared/src/enums/user.enum";
import { Prisma } from "@prisma/client";
import { assertUserClassRole } from "@/common/utils/userClassValidation.util";

export const TaskResultRepository = {
  async ensureMany(sessionId: string, contentId: string, userClassIds: string[]): Promise<TaskResultResponse[]> {
    return prisma.$transaction(async transaction => {
      const sessionContent = await transaction.sessionContent.findFirst({
        where: { sessionId, contentId, deletedAt: null, session: { deletedAt: null }, content: { deletedAt: null } },
        select: { session: { select: { classId: true } } },
      });
      if (!sessionContent) throw new Error("SESSION_CONTENT.NOT_FOUND");

      const memberships = userClassIds.length
        ? await transaction.userClass.findMany({
          where: {
            userClassId: { in: userClassIds },
            classId: sessionContent.session.classId,
            role: UserClassRole.STUDENT,
            deletedAt: null,
            status: UserClassStatus.ACTIVE,
            user: { status: UserStatus.ACTIVE, deletedAt: null },
          },
          select: { userClassId: true },
        })
        : [];
      const activeUserClassIds = memberships.map(({ userClassId }) => userClassId);

      if (activeUserClassIds.length) {
        await transaction.taskResult.updateMany({
          where: {
            sessionId,
            contentId,
            userClassId: { in: activeUserClassIds },
            deletedAt: { not: null },
          },
          data: { deletedAt: null },
        });
        await transaction.taskResult.createMany({
          data: activeUserClassIds.map(userClassId => ({
            userClassId,
            sessionId,
            contentId,
            status: TaskResultStatus.NOT_TAKEN,
            reviews: "",
          })),
          skipDuplicates: true,
        });
      }

      await transaction.taskResult.updateMany({
        where: {
          sessionId,
          contentId,
          deletedAt: null,
          ...(activeUserClassIds.length ? { userClassId: { notIn: activeUserClassIds } } : {}),
        },
        data: { deletedAt: new Date() },
      });

      return transaction.taskResult.findMany({
        where: {
          sessionId,
          contentId,
          userClassId: { in: activeUserClassIds },
          deletedAt: null,
          sessionContent: { deletedAt: null },
        },
        select: taskResultPublicSelect,
      });
    });
  },

  async upsert(sessionId: string, contentId: string, userClassId: string): Promise<TaskResultResponse> {
    return prisma.$transaction(async transaction => {
      const sessionContent = await transaction.sessionContent.findFirst({
        where: { sessionId, contentId, deletedAt: null, session: { deletedAt: null }, content: { deletedAt: null } },
        select: { session: { select: { classId: true } } },
      });
      if (!sessionContent) throw new Error("SESSION_CONTENT.NOT_FOUND");
      await assertUserClassRole(transaction, userClassId, sessionContent.session.classId, [UserClassRole.STUDENT]);
      return transaction.taskResult.upsert({
        where: { userClassId_sessionId_contentId: { userClassId, sessionId, contentId } },
        create: { userClassId, sessionId, contentId, status: TaskResultStatus.NOT_TAKEN, reviews: "" },
        update: { deletedAt: null },
        select: taskResultPublicSelect,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },

  async findByUserClassIdsSessionIdsAndContentIds({
    userClassIds,
    sessionIds,
    contentIds,
    activeMembersOnly = false,
  }: { userClassIds?: string[], sessionIds?: string[], contentIds?: string[], activeMembersOnly?: boolean }): Promise<TaskResultResponse[]> {
    return prisma.taskResult.findMany({
      where: {
        deletedAt: null,
        sessionContent: { deletedAt: null },
        ...(userClassIds && { userClassId: { in: userClassIds } }),
        ...(sessionIds && { sessionId: { in: sessionIds } }),
        ...(contentIds && { contentId: { in: contentIds } }),
        ...(activeMembersOnly
          ? { userClass: { status: UserClassStatus.ACTIVE, user: { status: UserStatus.ACTIVE } } }
          : {}),
      },
      select: taskResultPublicSelect,
    });
  },

  async updateTaskResult(sessionId: string, contentId: string, userClassId: string, data: UpdateTaskResultRequest): Promise<TaskResultResponse> {
    return prisma.$transaction(async transaction => {
      const sessionContent = await transaction.sessionContent.findFirst({
        where: { sessionId, contentId, deletedAt: null, session: { deletedAt: null }, content: { deletedAt: null } },
        select: { session: { select: { classId: true } } },
      });
      if (!sessionContent) throw new Error("SESSION_CONTENT.NOT_FOUND");
      await assertUserClassRole(transaction, userClassId, sessionContent.session.classId, [UserClassRole.STUDENT]);
      return transaction.taskResult.update({
        where: { userClassId_sessionId_contentId: { userClassId, sessionId, contentId } },
        data,
        select: taskResultPublicSelect,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },

  async deleteInvalidTaskResult(sessionId: string, contentId: string, userClassIds: string[]): Promise<number> {
    return prisma.taskResult.updateMany({
      where: {
        sessionId,
        contentId,
        userClassId: { notIn: userClassIds },
        sessionContent: { deletedAt: null },
      },
      data: {
        deletedAt: new Date()
      }
    }).then(result => result.count);
  },

  async deleteTaskResult(sessionId: string, contentId: string, userClassId: string): Promise<void> {
    await prisma.taskResult.updateMany({
      where: { sessionId, contentId, userClassId, deletedAt: null, sessionContent: { deletedAt: null } },
      data: { deletedAt: new Date() },
    });
  },

  async deleteTaskResultsByContent(sessionId: string, contentId: string): Promise<number> {
    return prisma.taskResult.updateMany({
      where: { sessionId, contentId, deletedAt: null, sessionContent: { deletedAt: null } },
      data: { deletedAt: new Date() },
    }).then(result => result.count);
  }
};
