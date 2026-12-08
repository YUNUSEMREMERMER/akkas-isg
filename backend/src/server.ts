import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";

const server = createApp().listen(env.PORT, () => {
  logger.info(`AKKAŞ İSG API ${env.PORT} portunda çalışıyor`);
});

function shutdown(signal: string) {
  logger.info(`${signal} alındı, sunucu kapatılıyor`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
