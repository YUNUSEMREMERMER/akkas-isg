import { z } from "zod";
import { paginationSchema } from "../../lib/validation.js";

export const createCertificatesSchema = z.object({
  items: z
    .array(
      z.object({
        employeeId: z.uuid("Geçersiz çalışan numarası."),
        videoId: z.uuid("Geçersiz video numarası."),
      }),
    )
    .min(1, "En az bir sertifika seçilmeli.")
    .max(100, "Tek seferde en fazla 100 sertifika oluşturulabilir."),
});

export const listCertificatesSchema = paginationSchema.extend({
  employeeId: z.uuid().optional(),
  videoId: z.uuid().optional(),
});

export const pendingCertificatesSchema = paginationSchema;
