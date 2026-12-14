import type { UserIdentity } from "../../entity";

export class LoginResponse {
  accessToken!: string;
  user!: UserIdentity;

  static from(entity: { accessToken: string; user: UserIdentity }): LoginResponse {
    return { accessToken: entity.accessToken, user: entity.user };
  }
}
