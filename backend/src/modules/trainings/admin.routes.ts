import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { AppError } from "../../lib/errors.js";
import { validate, validated } from "../../middlewares/validate.js";
import { uuidParamSchema } from "../../lib/validation.js";
import {
  adminListTrainingsSchema,
  trainingCompaniesSchema,
  trainingStatusSchema,
  updateTrainingSchema,
  updateVideoSchema,
  videoOrderSchema,
} from "./schemas.js";
import * as trainings from "./service.js";
import * as assignments from "./assignments.js";

/**
 * Admin eğitim yönetimi. Yetki kontrolü bağlandığı admin router'ında yapılır.
 * Eğitim ve videolar komutla eklenir (npm run add-training / add-video); burada düzenlenir.
 */
export const adminTrainingsRouter = Router();
export const adminVideosRouter = Router();

/** GET /admin/trainings?status=ACTIVE|PASSIVE&search= — silinmiş (arşivlenmiş) eğitimler listelenmez */
adminTrainingsRouter.get("/", validate("query", adminListTrainingsSchema), async (req, res) => {
  res.json(await trainings.adminListTrainings(validated(req, "query", adminListTrainingsSchema)));
});

/** PATCH /admin/trainings/:id/status — { status: "ACTIVE" | "PASSIVE" } */
adminTrainingsRouter.patch(
  "/:id/status",
  validate("params", uuidParamSchema),
  validate("body", trainingStatusSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { status } = validated(req, "body", trainingStatusSchema);
    res.json({ training: await trainings.adminSetTrainingStatus(id, status) });
  },
);

/** DELETE /admin/trainings/:id — eğitimi sil (arşivle); kayıtlar ve sertifikalar korunur */
adminTrainingsRouter.delete("/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  await trainings.adminArchiveTraining(id);
  res.status(204).end();
});

/** GET /admin/trainings/:id — eğitim, sıralı videoları ve firmalara göre tamamlayan çalışanlar */
adminTrainingsRouter.get("/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json(await trainings.adminGetTraining(id));
});

/** PATCH /admin/trainings/:id — { title?, description? } */
adminTrainingsRouter.patch(
  "/:id",
  validate("params", uuidParamSchema),
  validate("body", updateTrainingSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    res.json({ training: await trainings.adminUpdateTraining(id, validated(req, "body", updateTrainingSchema)) });
  },
);

/** PUT /admin/trainings/:id/video-order — { videoIds: [...] } eğitimdeki videoların hepsi, yeni sırasıyla */
adminTrainingsRouter.put(
  "/:id/video-order",
  validate("params", uuidParamSchema),
  validate("body", videoOrderSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { videoIds } = validated(req, "body", videoOrderSchema);
    res.json({ videos: await trainings.adminReorderVideos(id, videoIds) });
  },
);

/** GET /admin/trainings/:id/companies — tüm firmalar ve bu eğitime atanıp atanmadıkları */
adminTrainingsRouter.get("/:id/companies", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ items: await assignments.trainingCompanies(id) });
});

/** PUT /admin/trainings/:id/companies — { companyIds: [...] } eğitimi görecek firmaların tamamı */
adminTrainingsRouter.put(
  "/:id/companies",
  validate("params", uuidParamSchema),
  validate("body", trainingCompaniesSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { companyIds } = validated(req, "body", trainingCompaniesSchema);
    res.json({ items: await assignments.setTrainingCompanies(id, companyIds, req.user!.id) });
  },
);

/** PATCH /admin/videos/:id — { title } */
adminVideosRouter.patch("/:id", validate("params", uuidParamSchema), validate("body", updateVideoSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ video: await trainings.adminUpdateVideo(id, validated(req, "body", updateVideoSchema)) });
});

/** DELETE /admin/videos/:id — videoyu eğitimden çıkar (arşivle); eğitimin son videosu silinemez */
adminVideosRouter.delete("/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  await trainings.adminArchiveVideo(id);
  res.status(204).end();
});

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_COVER_BYTES, files: 1 } });

/** multipart/form-data içindeki "cover" alanını okur; multer hatalarını Türkçe hataya çevirir. */
function coverUpload(req: Request, res: Response, next: NextFunction) {
  upload.single("cover")(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "FILE_TOO_LARGE", "Kapak görseli en fazla 5 MB olabilir."));
    }
    if (err instanceof multer.MulterError) {
      return next(new AppError(400, "INVALID_UPLOAD", "Görsel \"cover\" alanında tek dosya olarak gönderilmeli."));
    }
    next(err);
  });
}

/** PUT /admin/trainings/:id/cover — multipart/form-data, alan adı "cover" (JPEG/PNG/WebP, en fazla 5 MB) */
adminTrainingsRouter.put("/:id/cover", validate("params", uuidParamSchema), coverUpload, async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  if (!req.file) throw new AppError(400, "INVALID_UPLOAD", "Kapak görseli seçilmedi.");
  res.json({ training: await trainings.adminSetCover(id, req.file.buffer) });
});

/** DELETE /admin/trainings/:id/cover — kapağı kaldır */
adminTrainingsRouter.delete("/:id/cover", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ training: await trainings.adminRemoveCover(id) });
});
