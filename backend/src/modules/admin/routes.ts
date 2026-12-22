import { Router } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { authorize, requireAuth } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { optionalPasswordSchema, uuidParamSchema } from "../../lib/validation.js";
import { createManagerSchema, listManagersSchema, managerStatusSchema } from "./schemas.js";
import * as admin from "./service.js";
import { adminTrainingsRouter, adminVideosRouter } from "../trainings/admin.routes.js";
import { companyTrainingsSchema } from "../trainings/schemas.js";
import * as assignments from "../trainings/assignments.js";

export const adminRouter = Router();
adminRouter.use(...requireAuth, authorize(Role.ADMIN));
adminRouter.use("/trainings", adminTrainingsRouter);
adminRouter.use("/videos", adminVideosRouter);

/** GET /admin/managers — firma yetkilileri (arama: ad, soyad, kullanıcı adı, firma kodu/unvanı) */
adminRouter.get("/managers", validate("query", listManagersSchema), async (req, res) => {
  res.json(await admin.listManagers(validated(req, "query", listManagersSchema)));
});

/** POST /admin/managers — firma yetkilisi oluştur; geçici şifre yanıtta bir kez döner */
adminRouter.post("/managers", validate("body", createManagerSchema), async (req, res) => {
  res.status(201).json(await admin.createManager(validated(req, "body", createManagerSchema)));
});

/** GET /admin/managers/:id */
adminRouter.get("/managers/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ manager: await admin.getManager(id) });
});

/** POST /admin/managers/:id/reset-password — { password? } boşsa sistem üretir */
adminRouter.post(
  "/managers/:id/reset-password",
  validate("params", uuidParamSchema),
  validate("body", optionalPasswordSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { password } = validated(req, "body", optionalPasswordSchema);
    res.json(await admin.resetManagerPassword(id, password));
  },
);

/** PATCH /admin/managers/:id/status — { status: "ACTIVE" | "PASSIVE" } */
adminRouter.patch(
  "/managers/:id/status",
  validate("params", uuidParamSchema),
  validate("body", managerStatusSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { status } = validated(req, "body", managerStatusSchema);
    res.json({ manager: await admin.setManagerStatus(id, status) });
  },
);

/** GET /admin/companies/:id/trainings — silinmemiş tüm eğitimler ve bu firmaya atanıp atanmadıkları */
adminRouter.get("/companies/:id/trainings", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ items: await assignments.companyTrainings(id) });
});

/** PUT /admin/companies/:id/trainings — { trainingIds: [...] } firmanın göreceği eğitimlerin tamamı */
adminRouter.put(
  "/companies/:id/trainings",
  validate("params", uuidParamSchema),
  validate("body", companyTrainingsSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { trainingIds } = validated(req, "body", companyTrainingsSchema);
    res.json({ items: await assignments.setCompanyTrainings(id, trainingIds, req.user!.id) });
  },
);
