import { z } from "zod";
import { passwordSchema } from "./password.js";

/** Ad ve soyad: harf, boşluk, kesme, tire ve nokta. */
export const personNameSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} zorunlu.`)
    .max(50, `${label} en fazla 50 karakter olabilir.`)
    .regex(/^[\p{L}][\p{L} .'-]*$/u, `${label} yalnızca harf içerebilir.`);

/**
 * Firma kodu: admin'in yetkili oluştururken girdiği kod. Büyük/küçük harf farkı olmasın diye
 * boşlukları alınıp büyük harfe çevrilerek saklanır.
 */
export function normalizeCompanyCode(value: string): string {
  return value.trim().replace(/\s+/g, "").replace(/[iı]/g, "I").replace(/İ/g, "I").toUpperCase();
}

export const companyCodeSchema = z
  .string()
  .trim()
  .min(1, "Firma kodu zorunlu.")
  .max(50, "Firma kodu en fazla 50 karakter olabilir.")
  .transform(normalizeCompanyCode);

/** Firma unvanı: sertifikalara basılır. */
export const companyNameSchema = z
  .string()
  .trim()
  .min(2, "Firma unvanı en az 2 karakter olmalı.")
  .max(200, "Firma unvanı en fazla 200 karakter olabilir.")
  .transform((v) => v.replace(/\s+/g, " "));

export const uuidParamSchema = z.object({ id: z.uuid("Geçersiz kayıt numarası.") });

/** Yöneticinin şifre girmesi isteğe bağlı; boş bırakılırsa sistem geçici şifre üretir. */
export const optionalPasswordSchema = z.object({ password: passwordSchema.optional() });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
});

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
