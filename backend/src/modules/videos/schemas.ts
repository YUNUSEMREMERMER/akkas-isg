import { z } from "zod";
import { paginationSchema } from "../../lib/validation.js";

export const adminListVideosSchema = paginationSchema.extend({
  status: z.enum(["ACTIVE", "PASSIVE"]).optional(),
});

export const videoStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PASSIVE"], "Durum ACTIVE veya PASSIVE olmalı."),
});

export const progressSchema = z.object({
  positionSeconds: z
    .number("Konum saniye cinsinden sayı olmalı.")
    .finite()
    .min(0, "Konum negatif olamaz.")
    .max(24 * 60 * 60, "Konum geçersiz."),
});
