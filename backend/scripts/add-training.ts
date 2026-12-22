/**
 * Yeni eğitim açar. Videoları sonra `npm run add-video -- --training <id> ...` ile eklenir.
 *
 * Kullanım:
 *   npm run add-training -- --title "Yangın Güvenliği" [--description "..."] [--cover ./kapak.jpg] [--order 1] [--passive]
 *
 * --passive: eğitim pasif açılır; videoları ekledikten sonra admin uygulamadan aktif yapar.
 * Video eklenmemiş eğitim çalışanlara zaten görünmez.
 */
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/prisma.js";
import { TrainingStatus } from "../src/generated/prisma/enums.js";
import { fail, IMAGE_EXTENSIONS, store } from "./media.js";

async function main() {
  const { values } = parseArgs({
    options: {
      title: { type: "string" },
      description: { type: "string" },
      cover: { type: "string" },
      order: { type: "string" },
      passive: { type: "boolean", default: false },
    },
  });
  const title = values.title?.trim();
  if (!title || title.length < 2) {
    fail('Kullanım: npm run add-training -- --title "Başlık" [--description ..] [--cover kapak.jpg] [--order sıra] [--passive]');
  }
  const sortOrder = values.order ? Number(values.order) : 0;
  if (!Number.isInteger(sortOrder)) fail("--order tam sayı olmalı.");
  const coverImageKey = values.cover ? store(values.cover, "covers", IMAGE_EXTENSIONS) : null;

  const training = await prisma.training.create({
    data: {
      title,
      description: values.description?.trim() || null,
      coverImageKey,
      sortOrder,
      status: values.passive ? TrainingStatus.PASSIVE : TrainingStatus.ACTIVE,
    },
  });
  console.log(`Eğitim açıldı: "${training.title}" (${training.status}) — id: ${training.id}`);
  console.log(`Video eklemek için: npm run add-video -- --training ${training.id} --file video.mp4 --title "Video başlığı"`);
  console.log("Eğitim henüz hiçbir firmaya atanmadı: uygulamada Eğitimler → eğitim → Firmalar bölümünden atayın.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
