import { Prisma } from "@prisma/client";
import { userSelect } from "../../user/repository/user.select";
import { sessionPublicSelect } from "../../session/repository/session.select";

export const attendancePublicSelect = Prisma.validator<Prisma.AttendanceSelect>()({
  userClassId: true,
  userClass: {
    select: {
      userClassId: true,
      user: { select: userSelect }
    }
  },
  session: {
    select: sessionPublicSelect
  },
  status: true,
  note: true,
});
