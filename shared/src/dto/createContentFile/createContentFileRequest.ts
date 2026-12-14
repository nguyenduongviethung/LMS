import { z } from "zod";
import { ContentFileRole } from "../../enums/contentFile.enum";

export const createContentFileRequestSchema = z.object({
  contentId: z.uuid(),
  fileId: z.uuid(),
  role: z.enum(ContentFileRole),
});
export type CreateContentFileRequest = z.infer<typeof createContentFileRequestSchema>;
