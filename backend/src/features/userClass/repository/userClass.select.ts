import { Prisma } from "@prisma/client"
import { userSelect } from "../../user/repository/user.select";
import { classPublicSelect } from "../../class/repository/class.select";

export const userClassPublicSelect = Prisma.validator<Prisma.UserClassSelect>()({
    userClassId: true,
    user: {
        select: userSelect,
    },
    class: {
        select: classPublicSelect
    },
    role: true,
    enrolledAt: true,
    deletedAt: true
});