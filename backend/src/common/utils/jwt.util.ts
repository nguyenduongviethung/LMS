import jwt from "jsonwebtoken";
import { UserIdentity } from "@shared/src/entity";
import { UnauthorizedError } from "../errors/UnauthorizedError";

const tokenLifetimeSeconds = (name: string, defaultValue: number): number => {
  const configuredValue = process.env[name];
  if (configuredValue === undefined) return defaultValue;

  const lifetime = Number(configuredValue);
  if (!Number.isSafeInteger(lifetime) || lifetime < 1) {
    throw new Error(`${name} must be a positive integer number of seconds`);
  }
  return lifetime;
};

export const JwtUtil = {
  generateAccessToken(user: UserIdentity): string {
    if (!user.accountRole) throw new Error("An account role is required for an access token");
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error("JWT_ACCESS_SECRET is not defined");
    const expiresInSeconds = tokenLifetimeSeconds("JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS", 900);

    return jwt.sign(
      {
        sub: user.userId,
        role: user.accountRole,
        classRoles: user.classRoles,
        accountRole: user.accountRole,
        tokenType: "access",
        name: user.name,
        email: user.email
      },
      secret,
      { expiresIn: expiresInSeconds }
    );
  },

  generateRefreshToken(user: UserIdentity): string {
    if (!user.accountRole) throw new Error("An account role is required for a refresh token");
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error("JWT_REFRESH_SECRET is not defined");
    const expiresInSeconds = tokenLifetimeSeconds("JWT_REFRESH_TOKEN_EXPIRES_IN_SECONDS", 2_592_000);

    return jwt.sign(
      {
        sub: user.userId,
        role: user.accountRole,
        classRoles: user.classRoles,
        accountRole: user.accountRole,
        tokenType: "refresh",
        name: user.name,
        email: user.email
      },
      secret,
      { expiresIn: expiresInSeconds }
    );
  },

  refreshTokenCookieMaxAgeMs(): number {
    return tokenLifetimeSeconds("JWT_REFRESH_TOKEN_EXPIRES_IN_SECONDS", 2_592_000) * 1_000;
  },

  verifyAccessToken(token: string): UserIdentity {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new Error("JWT_ACCESS_SECRET is not defined");

    try {
      const decoded = jwt.verify(token, secret) as jwt.JwtPayload;

      const tokenType = decoded.tokenType;
      if (tokenType !== "access") {
        throw new UnauthorizedError("Access token is invalid");
      }
      const accountRole = isUserRole(decoded.accountRole) ? decoded.accountRole : null;
      if (!accountRole) throw new UnauthorizedError("Access token has no account role");

      return {
        userId: String(decoded.sub),
        role: accountRole,
        accountRole,
        classRoles: Array.isArray(decoded.classRoles) ? decoded.classRoles.filter(isClassRole) : [],
        tokenType,
        name: decoded.name,
        email: decoded.email
      };
    } catch (err) {
      throw new UnauthorizedError("Access token is invalid or expired");
    }
  },

  verifyRefreshToken(token: string): UserIdentity {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error("JWT_REFRESH_SECRET is not defined");
    if (!token) throw new UnauthorizedError("Refresh token is missing");

    try {
      const decoded = jwt.verify(token, secret) as jwt.JwtPayload;
      const accountRole = isUserRole(decoded.accountRole) ? decoded.accountRole : null;
      if (decoded.tokenType !== "refresh" || !accountRole) {
        throw new UnauthorizedError("Refresh token is invalid");
      }

      return {
        userId: String(decoded.sub),
        role: accountRole,
        accountRole,
        classRoles: Array.isArray(decoded.classRoles) ? decoded.classRoles.filter(isClassRole) : [],
        tokenType: "refresh",
        name: decoded.name,
        email: decoded.email
      };
    } catch (err) {
      throw new UnauthorizedError("Refresh token is invalid or expired");
    }
  },
};

function isUserRole(value: unknown): value is "ADMIN" | "USER" {
  return value === "ADMIN" || value === "USER";
}

function isClassRole(value: unknown): value is "TEACHER" | "TEACHER_ASSISTANT" | "STUDENT" {
  return value === "TEACHER" ||
    value === "TEACHER_ASSISTANT" ||
    value === "STUDENT";
}
