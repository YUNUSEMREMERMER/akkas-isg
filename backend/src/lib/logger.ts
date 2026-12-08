import { pino } from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  // Şifre, token ve kişisel veriler loglara yazılmaz
  redact: {
    paths: [
      "req.headers.authorization",
      "*.password",
      "*.currentPassword",
      "*.newPassword",
      "*.refreshToken",
      "*.accessToken",
      "*.passwordHash",
    ],
    censor: "[gizli]",
  },
});
