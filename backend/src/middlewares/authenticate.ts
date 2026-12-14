import { Request, Response, NextFunction } from "express";
import { JwtUtil } from "../common/utils/jwt.util";
import { UnauthorizedError } from "../common/errors/UnauthorizedError";
import { UserRepository } from "../features/user/repository/user.repository";

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new UnauthorizedError());
    return;
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    next(new UnauthorizedError());
    return;
  }

  try {
    req.user = JwtUtil.verifyAccessToken(token);
  } catch (error) {
    next(new UnauthorizedError("Invalid or expired token"));
    return;
  }

  const status = await UserRepository.getStatus(req.user.userId);
  if (!status) {
    next(new UnauthorizedError("User account is no longer available"));
    return;
  }
  if (status === "SUSPENDED") {
    next(new UnauthorizedError("User account is suspended"));
    return;
  }
  const accountRole = await UserRepository.getUserRole(req.user.userId);
  if (!accountRole || req.user.accountRole !== accountRole) {
    next(new UnauthorizedError("User account role has changed"));
    return;
  }
  next();
};
