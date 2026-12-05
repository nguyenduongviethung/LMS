import { Prisma } from "@prisma/client"
import { sessionPublicSelect } from "../../session/repository/session.select";
import { contentPublicSelect } from "../../content/repository/content.select";

export const sessionContentPublicSelect = Prisma.validator<Prisma.SessionContentSelect>()({
    session: {
        select: sessionPublicSelect
    },
    content: {
        select: contentPublicSelect
    }
});