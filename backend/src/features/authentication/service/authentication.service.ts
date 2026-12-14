import { JwtUtil } from "../../../common/utils/jwt.util";
import { HashUtil } from "../../../common/utils/hash.util";
import { LoginRequest } from "@shared/src/dto/login/loginRequest";
import { UserIdentity } from "@shared/src/entity";
import { UserRepository } from "../../user/repository/user.repository";
import { UnauthorizedError } from "@/common/errors/UnauthorizedError";
import { UserRole } from "@shared/src/enums/user.enum";

export const AuthenticationService = {
  async login({ email, password }: LoginRequest) {
    const user = await UserRepository.findByEmail(email);

    if (!user) throw new UnauthorizedError("Invalid credentials");
    if (user.status === "SUSPENDED") throw new UnauthorizedError("User account is suspended");

    const correct = await HashUtil.compare(password, user.password);
    if (!correct) throw new UnauthorizedError("Invalid credentials");

    const identity: UserIdentity = {
      userId: user.userId,
      role: user.accountRole,
      accountRole: user.accountRole,
      classRoles: user.classRoles,
      name: user.name,
      email: user.email,
    };
    const accessToken = JwtUtil.generateAccessToken(identity);
    const refreshToken = JwtUtil.generateRefreshToken(identity);
    await UserRepository.storeRefreshToken(user.userId, refreshToken);

    return { accessToken, user: identity, refreshToken };
  },

  async refreshToken(rToken: string) {
    const payload = JwtUtil.verifyRefreshToken(rToken);
    const status = await UserRepository.getStatus(payload.userId);
    if (status !== "ACTIVE") {
      throw new UnauthorizedError("User account is suspended");
    }
    const storedToken = await UserRepository.getStoredRefreshToken(payload.userId);
    if (!storedToken || storedToken !== rToken) {
      throw new UnauthorizedError("Refresh token has been revoked");
    }

    const accountRole = await UserRepository.getUserRole(payload.userId);
    if (!accountRole) throw new UnauthorizedError("User is no longer available");
    const user = await UserRepository.findById(payload.userId);
    if (!user) throw new UnauthorizedError("User is no longer available");
    const identity: UserIdentity = {
      userId: user.userId,
      role: accountRole,
      accountRole,
      classRoles: user.classRoles,
      name: user.name,
      email: user.email,
    };
    const accessToken = JwtUtil.generateAccessToken(identity);
    const refreshToken = JwtUtil.generateRefreshToken(identity);
    const rotated = await UserRepository.rotateRefreshToken(payload.userId, rToken, refreshToken);
    if (!rotated) {
      throw new UnauthorizedError("Refresh token has already been used");
    }

    return {
      accessToken,
      refreshToken,
    };
  },

  async logout({ userId }: { userId: string }) {
    await UserRepository.deleteRefreshToken(userId);
  },
};
