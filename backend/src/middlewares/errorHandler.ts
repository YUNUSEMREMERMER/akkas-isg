import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "ROUTE_NOT_FOUND", message: "İstenen adres bulunamadı." } });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details !== undefined && { details: err.details }) },
    });
  }

  // express.json() geçersiz JSON veya çok büyük gövde için bu hataları üretir
  const status = (err as { status?: number; type?: string }).status;
  if (status === 400 || status === 413) {
    return res.status(status).json({
      error: {
        code: status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
        message: status === 413 ? "Gönderilen veri çok büyük." : "İstek gövdesi geçerli JSON değil.",
      },
    });
  }

  logger.error({ err, path: req.path }, "Beklenmeyen hata");
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Beklenmeyen bir hata oluştu." } });
}
