import { Router, type Request } from "express";
import { Role } from "../../generated/prisma/enums.js";
import { authorize, requireAuth } from "../../middlewares/auth.js";
import { validate, validated } from "../../middlewares/validate.js";
import { optionalPasswordSchema, uuidParamSchema } from "../../lib/validation.js";
import { employeeStatusSchema, listEmployeesSchema } from "./schemas.js";
import * as company from "./service.js";
import { employeeTrainingProgress } from "../trainings/service.js";
import * as certificates from "../certificates/service.js";
import {
  createCertificatesSchema,
  listCertificatesSchema,
  pendingCertificatesSchema,
} from "../certificates/schemas.js";

export const companyRouter = Router();
companyRouter.use(...requireAuth, authorize(Role.COMPANY_MANAGER));

/** Firma kimliği her zaman oturumdaki yetkiliden alınır. */
const companyOf = (req: Request) => req.user!.companyId!;

/** GET /company/employees/summary — aktif, onay bekleyen, pasif çalışan ve sertifika bekleyen eğitim sayıları */
companyRouter.get("/employees/summary", async (req, res) => {
  res.json(await company.getEmployeeCounts(companyOf(req)));
});

/** GET /company/employees?status=PENDING|ACTIVE|PASSIVE&search= */
companyRouter.get("/employees", validate("query", listEmployeesSchema), async (req, res) => {
  res.json(await company.listEmployees(companyOf(req), validated(req, "query", listEmployeesSchema)));
});

/** GET /company/employees/:id */
companyRouter.get("/employees/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ employee: await company.getEmployee(companyOf(req), id) });
});

/** GET /company/employees/:id/progress — çalışanın eğitim bazında durumu ve ilerleme yüzdesi */
companyRouter.get("/employees/:id/progress", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  const employee = await company.getEmployee(companyOf(req), id);
  res.json({ employee, trainings: await employeeTrainingProgress(employee.id) });
});

/** POST /company/employees/:id/approve — onay bekleyen kaydı onayla */
companyRouter.post("/employees/:id/approve", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ employee: await company.approveEmployee(companyOf(req), req.user!.id, id) });
});

/** POST /company/employees/:id/reject — onay bekleyen kaydı reddet (kayıt silinir) */
companyRouter.post("/employees/:id/reject", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  await company.rejectEmployee(companyOf(req), id);
  res.status(204).end();
});

/** PATCH /company/employees/:id/status — { status: "ACTIVE" | "PASSIVE" } */
companyRouter.patch(
  "/employees/:id/status",
  validate("params", uuidParamSchema),
  validate("body", employeeStatusSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { status } = validated(req, "body", employeeStatusSchema);
    res.json({ employee: await company.setEmployeeStatus(companyOf(req), id, status) });
  },
);

/** POST /company/employees/:id/reset-password — { password? } boşsa sistem üretir */
companyRouter.post(
  "/employees/:id/reset-password",
  validate("params", uuidParamSchema),
  validate("body", optionalPasswordSchema),
  async (req, res) => {
    const { id } = validated(req, "params", uuidParamSchema);
    const { password } = validated(req, "body", optionalPasswordSchema);
    res.json(await company.resetEmployeePassword(companyOf(req), id, password));
  },
);

// ---------------------------------------------------------------- Sertifikalar

/** GET /company/certificates/pending — eğitimi tamamlamış, sertifikası bekleyen çalışan-eğitim çiftleri */
companyRouter.get("/certificates/pending", validate("query", pendingCertificatesSchema), async (req, res) => {
  const { page, pageSize } = validated(req, "query", pendingCertificatesSchema);
  res.json(await certificates.listPendingCertificates(companyOf(req), page, pageSize));
});

/** POST /company/certificates — { items: [{ employeeId, trainingId }] } tek veya toplu oluşturma */
companyRouter.post("/certificates", validate("body", createCertificatesSchema), async (req, res) => {
  const { items } = validated(req, "body", createCertificatesSchema);
  res.status(201).json({ certificates: await certificates.createCertificates(companyOf(req), req.user!.id, items) });
});

/** GET /company/certificates?employeeId=&trainingId=&search= */
companyRouter.get("/certificates", validate("query", listCertificatesSchema), async (req, res) => {
  res.json(await certificates.listCompanyCertificates(companyOf(req), validated(req, "query", listCertificatesSchema)));
});

/** GET /company/certificates/:id — detay ve imzalı PDF bağlantısı (pdfUrl) */
companyRouter.get("/certificates/:id", validate("params", uuidParamSchema), async (req, res) => {
  const { id } = validated(req, "params", uuidParamSchema);
  res.json({ certificate: await certificates.getCompanyCertificate(companyOf(req), id) });
});
