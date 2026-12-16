import { Router } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { authorize, requireAuth } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { uuidParamSchema } from "../../lib/validation.js";
import { progressSchema } from "./schemas.js";
import * as trainings from "./service.js";
import * as certificates from "../certificates/service.js";

/** Firma çalışanının kendi işlemleri. */
export const myRouter = Router();
myRouter.use(...requireAuth, authorize(Role.EMPLOYEE));

/** GET /my/trainings — aktif eğitimler ve ilerleme durumu */
myRouter.get("/trainings", async (req, res) => {
  res.json({ items: await trainings.listMyTrainings(req.user!.id) });
});

/** GET /my/trainings/:id — eğitim, sıralı videoları, her videonun ilerlemesi ve kilit durumu */
myRouter.get("/trainings/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json(await trainings.getMyTraining(req.user!.id, id));
});

/** GET /my/videos/:id — video, imzalı izleme bağlantısı (streamUrl), kaldığı yer; kilitliyse 403 VIDEO_LOCKED */
myRouter.get("/videos/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ video: await trainings.getMyVideo(req.user!.id, id) });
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
    res.json(await trainings.recordProgress(req.user!.id, id, positionSeconds));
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
