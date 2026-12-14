import { Prisma } from "@prisma/client";

export const userSelect = Prisma.validator<Prisma.UserSelect>()({
  userId: true,
  name: true,
  email: true,
  phone: true,
  password: true,
  avatarKey: true,
  avatarContentType: true,
  birthDate: true,
  studyPlace: true,
  workPlace: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  userClasses: {
    where: { deletedAt: null, status: "ACTIVE" },
    select: { role: true },
  },
});