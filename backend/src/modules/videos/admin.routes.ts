import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { AppError } from "../../lib/errors.js";
import { validate, validated } from "../../middlewares/validate.js";
import { uuidParamSchema } from "../../lib/validation.js";
import { adminListVideosSchema, updateVideoSchema, videoStatusSchema } from "./schemas.js";
import * as videos from "./service.js";

/** Admin video yönetimi. Yetki kontrolü bağlandığı admin router'ında yapılır. */
export const adminVideosRouter = Router();

/** GET /admin/videos?status=ACTIVE|PASSIVE&search= — silinmiş (arşivlenmiş) videolar listelenmez */
adminVideosRouter.get("/", validate("query", adminListVideosSchema), async (req, res) => {
  res.json(await videos.adminListVideos(validated(req, "query", adminListVideosSchema)));
});

/** PATCH /admin/videos/:id/status — { status: "ACTIVE" | "PASSIVE" } */
adminVideosRouter.patch(
  "/:id/status",
  validate("params", uuidParamSchema),
  validate("body", videoStatusSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { status } = validated(req, "body", videoStatusSchema);
    res.json({ video: await videos.adminSetVideoStatus(id, status) });
  },
);

/** DELETE /admin/videos/:id — videoyu sil (arşivle); kayıtlar ve sertifikalar korunur */
adminVideosRouter.delete("/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  await videos.adminArchiveVideo(id);
  res.status(204).end();
});

/** GET /admin/videos/:id — video detayı ve firmalara göre tamamlayan çalışanlar */
adminVideosRouter.get("/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json(await videos.adminGetVideo(id));
});

/** PATCH /admin/videos/:id — { title?, description? } */
adminVideosRouter.patch("/:id", validate("params", uuidParamSchema), validate("body", updateVideoSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ video: await videos.adminUpdateVideo(id, validated(req, "body", updateVideoSchema)) });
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

/** PUT /admin/videos/:id/cover — multipart/form-data, alan adı "cover" (JPEG/PNG/WebP, en fazla 5 MB) */
adminVideosRouter.put("/:id/cover", validate("params", uuidParamSchema), coverUpload, async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  if (!req.file) throw new AppError(400, "INVALID_UPLOAD", "Kapak görseli seçilmedi.");
  res.json({ video: await videos.adminSetCover(id, req.file.buffer) });
});

/** DELETE /admin/videos/:id/cover — kapağı kaldır */
adminVideosRouter.delete("/:id/cover", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ video: await videos.adminRemoveCover(id) });
});
