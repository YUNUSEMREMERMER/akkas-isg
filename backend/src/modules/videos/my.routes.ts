import { Router } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { authorize, requireAuth } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { uuidParamSchema } from "../../lib/validation.js";
import { progressSchema } from "./schemas.js";
import * as videos from "./service.js";
import * as certificates from "../certificates/service.js";

/** Firma çalışanının kendi işlemleri. */
export const myRouter = Router();
myRouter.use(...requireAuth, authorize(Role.EMPLOYEE));

/** GET /my/videos — aktif eğitim videoları ve ilerleme durumu */
myRouter.get("/videos", async (req, res) => {
  res.json({ items: await videos.listMyVideos(req.user!.id) });
});

/** GET /my/videos/:id — detay, imzalı izleme bağlantısı (streamUrl) ve kaldığı yer */
myRouter.get("/videos/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ video: await videos.getMyVideo(req.user!.id, id) });
});

/**
 * POST /my/videos/:id/progress — { positionSeconds }
 * Oynatma başlarken, oynatma sırasında ~15 sn'de bir ve duraklatınca gönderilir.
 * Yanıttaki maxVerifiedSeconds, oynatıcının ileri sarmaya izin vereceği en ileri noktadır.
 */
myRouter.post(
  "/videos/:id/progress",
  validate("params", uuidParamSchema),
  validate("body", progressSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { positionSeconds } = validated(req, "body", progressSchema);
    res.json({ progress: await videos.recordProgress(req.user!.id, id, positionSeconds) });
  },
);

/** GET /my/certificates — çalışanın tüm sertifikaları */
myRouter.get("/certificates", async (req, res) => {
  res.json({ items: await certificates.listMyCertificates(req.user!.id) });
});

/** GET /my/certificates/:id — detay ve imzalı PDF bağlantısı (pdfUrl) */
myRouter.get("/certificates/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ certificate: await certificates.getMyCertificate(req.user!.id, id) });
});
