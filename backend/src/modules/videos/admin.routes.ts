import { Router } from "express";
import { validate, validated } from "../../middlewares/validate.js";
import { uuidParamSchema } from "../../lib/validation.js";
import { adminListVideosSchema, videoStatusSchema } from "./schemas.js";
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
