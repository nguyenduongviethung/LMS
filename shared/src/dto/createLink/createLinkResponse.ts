import { GetFileResponse } from "../getFile/getFileResponse";
import type { File } from "../../entity";

export class CreateLinkResponse extends GetFileResponse {
  static override from(entity: File): CreateLinkResponse {
    return GetFileResponse.from(entity);
  }
}
