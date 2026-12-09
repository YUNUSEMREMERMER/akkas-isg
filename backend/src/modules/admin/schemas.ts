import { z } from "zod";
import { passwordSchema } from "../../lib/password.js";
import { usernameSchema } from "../../lib/username.js";
import { companyCodeSchema, companyNameSchema, paginationSchema, personNameSchema } from "../../lib/validation.js";

export const createManagerSchema = z.object({
  companyCode: companyCodeSchema,
  companyName: companyNameSchema,
  username: usernameSchema,
  firstName: personNameSchema("Ad"),
  lastName: personNameSchema("Soyad"),
  // Boş bırakılırsa sistem geçici şifre üretir
  password: passwordSchema.optional(),
});

export const listManagersSchema = paginationSchema.extend({
  status: z.enum(["ACTIVE", "PASSIVE"]).optional(),
});

export const managerStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PASSIVE"], "Durum ACTIVE veya PASSIVE olmalı."),
});
