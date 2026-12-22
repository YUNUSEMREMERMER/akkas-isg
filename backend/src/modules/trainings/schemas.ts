import { z } from "zod";
import { paginationSchema } from "../../lib/validation.js";

export const adminListTrainingsSchema = paginationSchema.extend({
  status: z.enum(["ACTIVE", "PASSIVE"]).optional(),
});

export const trainingStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PASSIVE"], "Durum ACTIVE veya PASSIVE olmalı."),
});

export const progressSchema = z.object({
  positionSeconds: z
    .number("Konum saniye cinsinden sayı olmalı.")
    .finite()
    .min(0, "Konum negatif olamaz.")
    .max(24 * 60 * 60, "Konum geçersiz."),
});

export const titleSchema = z
  .string()
  .trim()
  .min(2, "Başlık en az 2 karakter olmalı.")
  .max(200, "Başlık en fazla 200 karakter olabilir.");

export const updateTrainingSchema = z
  .object({
    title: titleSchema.optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
      .transform((v) => v || null)
      .nullable()
      .optional(),
  })
  .refine((d) => d.title !== undefined || d.description !== undefined, { message: "Değiştirilecek bir alan gönderin." });

export const updateVideoSchema = z.object({ title: titleSchema });

export const videoOrderSchema = z.object({
  videoIds: z.array(z.uuid("Geçersiz video numarası.")).min(1, "En az bir video gönderilmeli.").max(200),
});

const idList = (message: string) => z.array(z.uuid(message), message).max(1000);

export const trainingCompaniesSchema = z.object({ companyIds: idList("Firma listesi geçersiz.") });
export const companyTrainingsSchema = z.object({ trainingIds: idList("Eğitim listesi geçersiz.") });
