import { Router } from "express";
import { isSafeKey, storageRoot, verifyMediaSignature } from "../../lib/storage.js";
import { ForbiddenError, NotFoundError } from "../../lib/errors.js";

export const mediaRouter = Router();

/**
 * GET /media/<anahtar>?exp=&sig= — imzalı bağlantıyla medya dosyası.
 * Range isteklerini destekler; video oynatıcı ileri/geri atlarken yalnızca gereken parçayı indirir.
 */
mediaRouter.get("/*key", (req, res, next) => {
  const segments = (req.params as { key?: string[] }).key ?? [];
  const key = segments.join("/");
  if (!isSafeKey(key)) return next(new NotFoundError("Dosya bulunamadı."));
  if (!verifyMediaSignature(key, req.query.exp, req.query.sig)) {
    return next(new ForbiddenError("MEDIA_LINK_INVALID", "Bağlantının süresi dolmuş veya geçersiz."));
  }

  // Bağlantı zaten imzalı; mobil uygulamanın web görünümü gibi farklı kökenlerden de yüklenebilsin
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.sendFile(
    key,
    {
      root: storageRoot,
      dotfiles: "deny",
      acceptRanges: true,
      maxAge: "1h",
      headers: { "Cache-Control": "private, max-age=3600" },
    },
    (err) => {
      if (!err) return;
      if (res.headersSent) return;
      const code = (err as NodeJS.ErrnoException).code;
      next(code === "ENOENT" || code === "EISDIR" ? new NotFoundError("Dosya bulunamadı.") : err);
    },
  );
});
