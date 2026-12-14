import { Prisma } from "@prisma/client";
import { UserClassRole, UserClassStatus } from "@shared/src/enums/userClass.enum";
import { BadRequestError } from "@/common/errors/BadRequestError";

export async function assertUserClassRole(
  transaction: Prisma.TransactionClient,
  userClassId: string,
  classId: string,
  roles: UserClassRole[],
): Promise<void> {
  const membership = await transaction.userClass.findFirst({
    where: {
      userClassId,
      classId,
      role: { in: roles },
      status: UserClassStatus.ACTIVE,
      deletedAt: null,
      user: { status: "ACTIVE", deletedAt: null },
      class: { status: "OPEN", deletedAt: null },
    },
    select: { userClassId: true },
  });
  if (!membership) throw new BadRequestError("USER_CLASS.INVALID_ROLE_FOR_CLASS");
}
