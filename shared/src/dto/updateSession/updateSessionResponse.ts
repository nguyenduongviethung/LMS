import { CreateSessionResponse } from "../createSession/createSessionResponse";
import type { Session } from "../../entity";

export class UpdateSessionResponse extends CreateSessionResponse {
  static override from(entity: Session): UpdateSessionResponse {
    return CreateSessionResponse.from(entity);
  }
}
