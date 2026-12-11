import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import { requestLang, translate, translateDetails } from "../lib/i18n.js";
import { logger } from "../lib/logger.js";

export function notFoundHandler(req: Request, res: Response) {
  res
    .status(404)
    .json({ error: { code: "ROUTE_NOT_FOUND", message: translate("İstenen adres bulunamadı.", requestLang(req)) } });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const lang = requestLang(req);
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: translate(err.message, lang),
        ...(err.details !== undefined && { details: translateDetails(err.details, lang) }),
      },
    });
  }

  // express.json() geçersiz JSON veya çok büyük gövde için bu hataları üretir
  const status = (err as { status?: number; type?: string }).status;
  if (status === 400 || status === 413) {
    return res.status(status).json({
      error: {
        code: status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
        message: translate(status === 413 ? "Gönderilen veri çok büyük." : "İstek gövdesi geçerli JSON değil.", lang),
      },
    });
  }

  logger.error({ err, path: req.path }, "Beklenmeyen hata");
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: translate("Beklenmeyen bir hata oluştu.", lang) } });
}
