import type { User } from "../../entity";

export interface UpdateUserStatusResponse {
  userId: string;
  status: User["status"];
  updatedAt: Date;
}
