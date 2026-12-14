import { CreateContentResponse } from "../createContent/createContentResponse";
import type { Content } from "../../entity";

export class UpdateContentResponse extends CreateContentResponse {
  static override from(entity: Content): UpdateContentResponse {
    return CreateContentResponse.from(entity);
  }
}
