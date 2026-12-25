import { Router } from "express";
import { env } from "../../config/env.js";
import { requestLang, translate } from "../../lib/i18n.js";
import { authenticate } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { changePasswordSchema, deleteAccountSchema, loginSchema, refreshSchema, registerSchema } from "./schemas.js";
import * as auth from "./service.js";
import { createLoginLimiters, createRegisterLimiter } from "./rateLimit.js";

export const authRouter = Router();

const loginLimiters = createLoginLimiters({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
  perAccount: env.LOGIN_RATE_LIMIT_MAX,
  perIp: env.LOGIN_IP_RATE_LIMIT_MAX,
  enabled: env.NODE_ENV !== "test",
});
const registerLimiter = createRegisterLimiter({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
  limit: env.REGISTER_RATE_LIMIT_MAX,
  enabled: env.NODE_ENV !== "test",
});

/** POST /auth/register — çalışan kaydı; hesap yetkili onayına kadar "onay bekliyor" olur */
authRouter.post("/register", registerLimiter, validate("body", registerSchema), async (req, res) => {
  const result = await auth.registerEmployee(validated(req, "body", registerSchema));
  res.status(201).json({ ...result, message: translate(result.message, requestLang(req)) });
});

/** POST /auth/login — kullanıcı adı ve şifre ile giriş */
authRouter.post("/login", ...loginLimiters, validate("body", loginSchema), async (req, res) => {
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
/** DELETE /auth/me — { password } çalışanın kendi hesabını kalıcı olarak silmesi → 204 */
authRouter.delete("/me", authenticate, validate("body", deleteAccountSchema), async (req, res) => {
  const { password } = validated(req, "body", deleteAccountSchema);
  await auth.deleteOwnAccount(req.user!.id, password);
  res.status(204).end();
});

authRouter.post("/change-password", authenticate, validate("body", changePasswordSchema), async (req, res) => {
  const { currentPassword, newPassword } = validated(req, "body", changePasswordSchema);
  res.json(await auth.changePassword(req.user!.id, currentPassword, newPassword));
});
