import { Request, Response } from 'express';
import { AuthenticationService } from '../service/authentication.service';
import { z } from 'zod';
import { BadRequestError } from '@/common/errors/BadRequestError';
import { UnauthorizedError } from '@/common/errors/UnauthorizedError';
import { loginRequestSchema, LoginRequest } from '@shared/src/dto/login/loginRequest';
import { refreshTokenRequestSchema } from '@shared/src/dto/refreshToken/refreshTokenRequest';
import { JwtUtil } from '@/common/utils/jwt.util';

export interface LogoutRequest {
  userId: string;
}

const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: JwtUtil.refreshTokenCookieMaxAgeMs(),
});

export const AuthenticationController = {
  async login(req: Request<{}, {}, LoginRequest>, res: Response) {
    const parsed = loginRequestSchema.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError(parsed.error.message);
    const result = await AuthenticationService.login(parsed.data);
    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());
    return res.json({ accessToken: result.accessToken, user: result.user });
  },

  async me(req: Request, res: Response) {
    return res.json(req.user);
  },
  async refreshToken(req: Request, res: Response) {
    const parsed = refreshTokenRequestSchema.shape.refreshToken.safeParse(req.cookies.refreshToken);
    if (!parsed.success) throw new UnauthorizedError("Refresh token is missing");
    const result = await AuthenticationService.refreshToken(parsed.data);
    res.cookie("refreshToken", result.refreshToken, refreshCookieOptions());
    return res.json({ accessToken: result.accessToken });
  },

  async logout(req: Request<{}, {}, {}>, res: Response) {
    if (!req.user) throw new UnauthorizedError();
    await AuthenticationService.logout({ userId: req.user!.userId });
    const { maxAge: _maxAge, ...cookieOptions } = refreshCookieOptions();
    res.clearCookie("refreshToken", cookieOptions);
    return res.json({ message: "Logged out" });
  },
};
