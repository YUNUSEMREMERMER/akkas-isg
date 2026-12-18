import express from "express";
import helmet from "helmet";
import cors from "cors";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { authRouter } from "./modules/auth/routes.js";
import { adminRouter } from "./modules/admin/routes.js";
import { companyRouter } from "./modules/company/routes.js";
import { mediaRouter } from "./modules/media/routes.js";
import { myRouter } from "./modules/trainings/my.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  // Mobil uygulama CORS'a tabi değildir; liste yalnızca ileride eklenecek web istemcileri içindir
  app.use(cors({ origin: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : false }));
  app.use(express.json({ limit: "100kb" }));
  // Sağlık kontrolü (Docker her 15 sn'de bir sorar) kayıtları doldurmasın
  app.use(pinoHttp({ logger, autoLogging: env.NODE_ENV !== "test" && { ignore: (req) => req.url === "/health" } }));

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", database: "ok" });
    } catch {
      res.status(503).json({ status: "error", database: "unreachable" });
    }
  });

  // İmzalı medya bağlantıları (video, kapak görseli, sertifika PDF'i)
  app.use("/media", mediaRouter);

  const api = express.Router();
  // API yanıtları kişiye özel ve sık değişir: telefonun HTTP önbelleği eski veriyi göstermesin
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use("/auth", authRouter);
  api.use("/admin", adminRouter);
  api.use("/my", myRouter);
  api.use("/company", companyRouter);
  app.use("/api/v1", api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
