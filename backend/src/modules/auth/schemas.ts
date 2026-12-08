import { z } from "zod";
import { passwordSchema } from "../../lib/password.js";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Kullanıcı adı zorunlu.").max(100),
  password: z.string().min(1, "Şifre zorunlu.").max(200),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Yenileme anahtarı zorunlu.").max(200),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Mevcut şifre zorunlu.").max(200),
    newPassword: passwordSchema,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    path: ["newPassword"],
    message: "Yeni şifre mevcut şifreden farklı olmalı.",
  });
