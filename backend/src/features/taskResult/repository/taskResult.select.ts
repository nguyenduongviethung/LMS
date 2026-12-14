import { Prisma } from "@prisma/client";
import { userSelect } from "../../user/repository/user.select";
import { contentPublicSelect } from "../../content/repository/content.select";

export const taskResultPublicSelect = Prisma.validator<Prisma.TaskResultSelect>()({
  userClassId: true,
  sessionId: true,
  contentId: true,
  userClass: {
    select: {
      userClassId: true,
      user: { select: userSelect }
    }
  },
  score: true,
  status: true,
  reviews: true
});
