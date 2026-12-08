import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { verifyAccessToken } from "../lib/tokens.js";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { UserStatus, type Role } from "../generated/prisma/enums.js";
import type { AuthUser } from "../types/express.js";

/**
 * Bearer token'ı doğrular ve kullanıcının güncel durumunu her istekte veritabanından okur.
 * Böylece pasife alınan kullanıcı, elindeki erişim anahtarının süresi dolmadan da engellenir.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new UnauthorizedError());
  }

  let payload;
  try {
    payload = verifyAccessToken(header.slice("Bearer ".length));
  } catch {
    return next(new UnauthorizedError("TOKEN_INVALID", "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın."));
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, companyId: true, status: true, mustChangePassword: true },
  });
  if (!user || user.status !== UserStatus.ACTIVE) {
    return next(new UnauthorizedError("ACCOUNT_INACTIVE", "Hesabınız aktif değil. Yöneticinize başvurun."));
  }

  req.user = user satisfies AuthUser;
  next();
}

/** İlk girişte veya şifre sıfırlandıktan sonra, şifre değişene kadar diğer işlemleri engeller. */
export function requirePasswordChanged(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.mustChangePassword) {
    return next(
      new ForbiddenError("PASSWORD_CHANGE_REQUIRED", "Devam etmeden önce yeni şifrenizi belirlemelisiniz."),
    );
  }
  next();
}

export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ForbiddenError());
    }
    next();
  };
}

/** authenticate + requirePasswordChanged: korumalı route'ların çoğu için. */
export const requireAuth = [authenticate, requirePasswordChanged];
