import { z } from "zod";

/**
 * Kullanıcı adı tüm sistemde benzersizdir ve büyük/küçük harf duyarsızdır.
 * Veritabanına küçük harfe çevrilerek kaydedilir. Türkçe/İngilizce klavye farkı giriş
 * yapmayı engellemesin diye İ, I ve ı harflerinin hepsi "i" kabul edilir
 * (ör. "ADMIN", "admın" ve "admin" aynı kullanıcı adıdır).
 */
export function normalizeUsername(value: string): string {
  return value.trim().normalize("NFC").replace(/[İIı]/g, "i").toLowerCase();
}

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Kullanıcı adı en az 3 karakter olmalı.")
  .max(50, "Kullanıcı adı en fazla 50 karakter olabilir.")
  .regex(/^[\p{L}\d._-]+$/u, "Kullanıcı adı yalnızca harf, rakam, nokta, tire ve alt çizgi içerebilir.")
  .transform(normalizeUsername);
