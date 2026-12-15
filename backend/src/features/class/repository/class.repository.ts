import { prisma } from '../../../database/client';
import { classPublicSelect } from './class.select';
import { ClassResponse } from "@shared/src/dto/getClass/getClassResponse";
import { CreateClassRequest } from "@shared/src/dto/createClass/createClassRequest";
import { UpdateClassRequest } from "@shared/src/dto/updateClass/updateClassRequest";

export const ClassRepository = {
  async findAllIds(): Promise<string[]> {
    return prisma.class.findMany({
      where: { deletedAt: null },
      select: { classId: true },
    }).then(classes => classes.map(c => c.classId));
  },

  async findByIds(classIds: string[]): Promise<ClassResponse[]> {
    return prisma.class.findMany({
      where: {
        deletedAt: null,
        classId: { in: classIds }
      },
      select: classPublicSelect,
    });
  },

  async findById(classId: string): Promise<ClassResponse | null> {
    return prisma.class.findFirst({
      where: {
        deletedAt: null,
        classId,
      },
      select: classPublicSelect,
    });
  },

  async findBySessionId(sessionId: string): Promise<ClassResponse[]> {
    return prisma.class.findMany({
      where: {
        sessions: {
          some: {
            sessionId,
          },
        },
        deletedAt: null,
      },
      select: classPublicSelect,
    });
  },

  async findByContentId(contentId: string): Promise<ClassResponse[]> {
    return prisma.class.findMany({
      where: {
        sessions: {
          some: {
            sessionContents: {
              some: {
                contentId,
                deletedAt: null,
              },
            },
          },
        },
        deletedAt: null,
      },
      select: classPublicSelect,
    });
  },

  create(data: CreateClassRequest): Promise<ClassResponse> {
    return prisma.class.create({
      data,
      select: classPublicSelect
    });
  },


  update(classId: string, data: UpdateClassRequest): Promise<ClassResponse> {
    return prisma.class.update({
      where: { classId },
      data,
      select: classPublicSelect,
    });
  },

  delete(classId: string): Promise<ClassResponse> {
    return prisma.class.update({
      data: { deletedAt: new Date() },
      where: { classId },
      select: classPublicSelect,
    });
  }
};