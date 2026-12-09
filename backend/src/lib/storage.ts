import { createHmac, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { env } from "../config/env.js";

/** Medya dosyalarının kök klasörü (mutlak yol). */
export const storageRoot = path.resolve(env.STORAGE_DIR);

/**
 * Depolama anahtarı: kök klasöre göre yol, ör. "videos/3f2c….mp4".
 * Yalnızca güvenli karakterler; ".." ve mutlak yollar kabul edilmez.
 */
export function isSafeKey(key: string): boolean {
  return (
    /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(key) &&
    !key.split("/").some((part) => part === "" || part === "." || part === "..")
  );
}

function sign(key: string, exp: number): string {
  return createHmac("sha256", env.MEDIA_SIGNING_SECRET).update(`${key}\n${exp}`).digest("base64url");
}

/**
 * Kısa süreli imzalı medya bağlantısı üretir. Dosyalar herkese açık adresle sunulmaz;
 * bağlantı süresi dolunca geçersiz olur.
 */
export function signedMediaUrl(key: string, ttlMinutes = env.MEDIA_URL_TTL_MINUTES): string {
  const exp = Math.floor(Date.now() / 1000) + ttlMinutes * 60;
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  return `${env.PUBLIC_BASE_URL}/media/${encodedKey}?exp=${exp}&sig=${sign(key, exp)}`;
}

export function verifyMediaSignature(key: string, exp: unknown, sig: unknown): boolean {
  if (typeof exp !== "string" || typeof sig !== "string" || !/^\d+$/.test(exp)) return false;
  const expNum = Number(exp);
  if (expNum < Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(sign(key, expNum));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
