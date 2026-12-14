import { CreateUserResponse } from "../createUser/createUserResponse";
import type { User } from "../../entity";

export class UpdateUserResponse extends CreateUserResponse {
  static override from(entity: User): UpdateUserResponse {
    return CreateUserResponse.from(entity);
  }
}
