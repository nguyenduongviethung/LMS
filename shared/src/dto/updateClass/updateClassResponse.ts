import { CreateClassResponse } from "../createClass/createClassResponse";
import type { Class } from "../../entity";

export class UpdateClassResponse extends CreateClassResponse {
  static override from(entity: Class): UpdateClassResponse {
    return CreateClassResponse.from(entity);
  }
}
