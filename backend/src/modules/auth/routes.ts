import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
import { authenticate } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { changePasswordSchema, loginSchema, refreshSchema, registerSchema } from "./schemas.js";
import * as auth from "./service.js";

export const authRouter = Router();

const attemptLimiter = () =>
  rateLimit({
    windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => env.NODE_ENV === "test",
    message: {
      error: { code: "TOO_MANY_ATTEMPTS", message: "Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin." },
    },
  });
const loginLimiter = attemptLimiter();
const registerLimiter = attemptLimiter();

/** POST /auth/register — çalışan kaydı; hesap yetkili onayına kadar "onay bekliyor" olur */
authRouter.post("/register", registerLimiter, validate("body", registerSchema), async (req, res) => {
  res.status(201).json(await auth.registerEmployee(validated(req, "body", registerSchema)));
});

/** POST /auth/login — kullanıcı adı ve şifre ile giriş */
authRouter.post("/login", loginLimiter, validate("body", loginSchema), async (req, res) => {
  const { username, password } = validated(req, "body", loginSchema);
  res.json(await auth.login(username, password));
});

/** POST /auth/refresh — yenileme anahtarıyla yeni anahtar çifti al */
authRouter.post("/refresh", validate("body", refreshSchema), async (req, res) => {
  const { refreshToken } = validated(req, "body", refreshSchema);
  res.json(await auth.refresh(refreshToken));
});

/** POST /auth/logout — bu cihazdaki oturumu kapat */
authRouter.post("/logout", validate("body", refreshSchema), async (req, res) => {
  const { refreshToken } = validated(req, "body", refreshSchema);
  await auth.logout(refreshToken);
  res.status(204).end();
});

/** GET /auth/me — oturumdaki kullanıcı. Şifre değiştirme zorunluyken de çalışır. */
authRouter.get("/me", authenticate, async (req, res) => {
  res.json({ user: await auth.getMe(req.user!.id) });
});

/** POST /auth/change-password — şifre değiştir (ilk girişteki zorunlu değişiklik dahil) */
authRouter.post("/change-password", authenticate, validate("body", changePasswordSchema), async (req, res) => {
  const { currentPassword, newPassword } = validated(req, "body", changePasswordSchema);
  res.json(await auth.changePassword(req.user!.id, currentPassword, newPassword));
});
