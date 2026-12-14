import { GetFileResponse } from "../getFile/getFileResponse";
import type { File } from "../../entity";

export class UploadFileResponse extends GetFileResponse {
  static override from(entity: File): UploadFileResponse {
    return GetFileResponse.from(entity);
  }
}
