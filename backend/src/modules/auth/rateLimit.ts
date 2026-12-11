import type { Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { requestLang, translate } from "../../lib/i18n.js";
import { normalizeUsername } from "../../lib/username.js";

const TOO_MANY = (req: Request) => ({
  error: {
    code: "TOO_MANY_ATTEMPTS",
    message: translate("Çok fazla hatalı deneme yapıldı. Lütfen biraz sonra tekrar deneyin.", requestLang(req)),
  },
});

const clientIp = (req: Request) => ipKeyGenerator(req.ip ?? "unknown");

/**
 * Giriş denemesi sınırları. Yalnızca **başarısız** denemeler sayılır; başarılı giriş hakkı
 * eksiltmez. İki katman vardır:
 *
 * 1. Aynı IP'den aynı kullanıcı adına (perAccount): bir hesabın şifresinin denenmesini engeller.
 *    Bir çalışanın hatalı denemeleri aynı ağdaki diğer çalışanları etkilemez.
 * 2. Aynı IP'den tüm kullanıcı adlarına toplam (perIp): birçok hesabın tek kaynaktan
 *    denenmesini engeller. Bir fabrikanın tüm çalışanları aynı internet bağlantısını
 *    (aynı IP'yi) kullanabileceği için bu sınır yüksek tutulur.
 */
export function createLoginLimiters(opts: {
  windowMs: number;
  perAccount: number;
  perIp: number;
  enabled: boolean;
}): RequestHandler[] {
  const common = {
    windowMs: opts.windowMs,
    standardHeaders: "draft-8" as const,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    skip: () => !opts.enabled,
    message: (req: Request) => TOO_MANY(req),
  };
  const perAccount = rateLimit({
    ...common,
    limit: opts.perAccount,
    keyGenerator: (req) => {
      const username = typeof req.body?.username === "string" ? normalizeUsername(req.body.username) : "";
      return `${clientIp(req)}|${username}`;
    },
  });
  const perIp = rateLimit({ ...common, limit: opts.perIp, keyGenerator: clientIp });
  return [perAccount, perIp];
}

/** Çalışan kaydı sınırı: aynı IP'den belirli sürede yapılabilecek kayıt isteği sayısı. */
export function createRegisterLimiter(opts: { windowMs: number; limit: number; enabled: boolean }): RequestHandler {
  return rateLimit({
    windowMs: opts.windowMs,
    limit: opts.limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => !opts.enabled,
    keyGenerator: clientIp,
    message: (req: Request) => TOO_MANY(req),
  });
}
