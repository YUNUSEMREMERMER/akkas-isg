/** Komutların ortak yardımcıları: hata çıkışı ve dosyayı depolama klasörüne kopyalama. */
import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { env } from "../src/config/env.js";
import { storageRoot } from "../src/lib/storage.js";

export const VIDEO_EXTENSIONS = [".mp4", ".m4v", ".mov"];
export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export function fail(message: string): never {
  console.error(`Hata: ${message}`);
  process.exit(1);
}

export function requireFile(file: string) {
  if (!existsSync(file) || !statSync(file).isFile()) fail(`Dosya bulunamadı: ${file}`);
}

/** Dosyayı depolama klasörüne benzersiz bir adla kopyalar, depolama anahtarını döner. */
export function store(file: string, folder: string, allowed: string[]): string {
  if (env.MEDIA_READ_ONLY) {
    fail("Test ortamında video ve kapak eklenemez; videolar canlı ortamda eklenir ve test ortamına kopyayla gelir.");
  }
  requireFile(file);
  const ext = path.extname(file).toLowerCase();
  if (!allowed.includes(ext)) fail(`Desteklenmeyen dosya türü (${ext}). İzin verilenler: ${allowed.join(", ")}`);
  const key = `${folder}/${randomUUID()}${ext}`;
  mkdirSync(path.join(storageRoot, folder), { recursive: true });
  copyFileSync(file, path.join(storageRoot, key));
  return key;
}

export const formatDuration = (s: number) => `${Math.floor(s / 60)} dk ${s % 60} sn`;
