/**
 * Bir eğitime video ekler: dosyayı depolama klasörüne kopyalar ve veritabanına kaydeder.
 *
 * Kullanım:
 *   npm run add-video -- --training <eğitim id> --file ./yangin-1.mp4 --title "Yangının sınıfları" \
 *     [--duration 754] [--position 2]
 *
 * --position verilmezse video eğitimin sonuna eklenir (1 = ilk sıra).
 * --duration verilmezse süre ffprobe ile (ffmpeg paketi) otomatik okunur.
 *
 * Eğitimi tamamlamış çalışanlar tamamlanmış kalır; eğitimi henüz bitirmemiş olanlar yeni videoyu da izler.
 */
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/prisma.js";
import { TrainingStatus } from "../src/generated/prisma/enums.js";
import { fail, formatDuration, requireFile, store, VIDEO_EXTENSIONS } from "./media.js";

function readDuration(file: string): number {
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file],
      { encoding: "utf8" },
    );
    const seconds = Math.round(Number(out.trim()));
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error();
    return seconds;
  } catch {
    fail("Video süresi okunamadı. ffmpeg kurun veya süreyi --duration <saniye> ile verin.");
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      training: { type: "string" },
      file: { type: "string" },
      title: { type: "string" },
      duration: { type: "string" },
      position: { type: "string" },
    },
  });
  const title = values.title?.trim();
  if (!values.training || !values.file || !title || title.length < 2) {
    fail('Kullanım: npm run add-video -- --training <eğitim id> --file <video.mp4> --title "Başlık" [--duration saniye] [--position sıra]');
  }
  if (!/^[0-9a-f-]{36}$/i.test(values.training)) fail("--training geçerli bir eğitim id'si olmalı (npm run list-trainings).");
  const training = await prisma.training.findFirst({
    where: { id: values.training, status: { not: TrainingStatus.ARCHIVED } },
    include: { videos: { where: { archivedAt: null }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } } },
  });
  if (!training) fail("Eğitim bulunamadı. Eğitimleri görmek için: npm run list-trainings");

  requireFile(values.file);
  const durationSeconds = values.duration ? Number(values.duration) : readDuration(values.file);
  if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) fail("--duration pozitif tam sayı (saniye) olmalı.");
  const count = training.videos.length;
  const position = values.position ? Number(values.position) : count + 1;
  if (!Number.isInteger(position) || position < 1 || position > count + 1) fail(`--position 1 ile ${count + 1} arasında olmalı.`);

  const videoKey = store(values.file, "videos", VIDEO_EXTENSIONS);

  // Sıralar 0'dan başlayıp ardışık yeniden yazılır; yeni video istenen yere girer
  const video = await prisma.$transaction(async (tx) => {
    const created = await tx.video.create({
      data: { trainingId: training.id, title, videoKey, durationSeconds, position: position - 1 },
    });
    const ordered = training.videos.map((v) => v.id);
    ordered.splice(position - 1, 0, created.id);
    await Promise.all(ordered.map((id, idx) => tx.video.update({ where: { id }, data: { position: idx } })));
    return created;
  });
  console.log(
    `Video eklendi: "${video.title}" (${formatDuration(durationSeconds)}) → "${training.title}" eğitiminin ${position}. videosu — id: ${video.id}`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
