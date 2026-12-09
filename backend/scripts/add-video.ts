/**
 * Sisteme elle eğitim videosu ekler: dosyayı depolama klasörüne kopyalar ve veritabanına kaydeder.
 *
 * Kullanım:
 *   npm run add-video -- --file ./yangin.mp4 --title "Yangın Güvenliği" \
 *     [--description "..."] [--cover ./kapak.jpg] [--duration 754] [--order 1] [--passive]
 *
 * --duration verilmezse süre ffprobe ile (ffmpeg paketi) otomatik okunur.
 * --passive verilirse video pasif eklenir; admin uygulamadan aktif yapabilir.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/prisma.js";
import { storageRoot } from "../src/lib/storage.js";
import { VideoStatus } from "../src/generated/prisma/enums.js";

const VIDEO_EXTENSIONS = [".mp4", ".m4v", ".mov"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

function fail(message: string): never {
  console.error(`Hata: ${message}`);
  process.exit(1);
}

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

/** Dosyayı depolama klasörüne benzersiz bir adla kopyalar, depolama anahtarını döner. */
function store(file: string, folder: string, allowed: string[]): string {
  if (!existsSync(file) || !statSync(file).isFile()) fail(`Dosya bulunamadı: ${file}`);
  const ext = path.extname(file).toLowerCase();
  if (!allowed.includes(ext)) fail(`Desteklenmeyen dosya türü (${ext}). İzin verilenler: ${allowed.join(", ")}`);
  const key = `${folder}/${randomUUID()}${ext}`;
  mkdirSync(path.join(storageRoot, folder), { recursive: true });
  copyFileSync(file, path.join(storageRoot, key));
  return key;
}

async function main() {
  const { values } = parseArgs({
    options: {
      file: { type: "string" },
      title: { type: "string" },
      description: { type: "string" },
      cover: { type: "string" },
      duration: { type: "string" },
      order: { type: "string" },
      passive: { type: "boolean", default: false },
    },
  });
  if (!values.file || !values.title?.trim()) {
    fail('Kullanım: npm run add-video -- --file <video.mp4> --title "Başlık" [--description ..] [--cover kapak.jpg] [--duration saniye] [--order sıra] [--passive]');
  }

  if (!existsSync(values.file) || !statSync(values.file).isFile()) fail(`Dosya bulunamadı: ${values.file}`);
  const durationSeconds = values.duration ? Number(values.duration) : readDuration(values.file);
  if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) fail("--duration pozitif tam sayı (saniye) olmalı.");
  const sortOrder = values.order ? Number(values.order) : 0;
  if (!Number.isInteger(sortOrder)) fail("--order tam sayı olmalı.");

  const videoKey = store(values.file, "videos", VIDEO_EXTENSIONS);
  const coverImageKey = values.cover ? store(values.cover, "covers", IMAGE_EXTENSIONS) : null;

  const video = await prisma.video.create({
    data: {
      title: values.title.trim(),
      description: values.description?.trim() || null,
      videoKey,
      coverImageKey,
      durationSeconds,
      sortOrder,
      status: values.passive ? VideoStatus.PASSIVE : VideoStatus.ACTIVE,
    },
  });
  const min = Math.floor(durationSeconds / 60);
  console.log(`Video eklendi: "${video.title}" (${min} dk ${durationSeconds % 60} sn, ${video.status}) — id: ${video.id}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
