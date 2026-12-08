import { z } from "zod";
import { paginationSchema } from "../../lib/validation.js";

export const listEmployeesSchema = paginationSchema.extend({
  status: z.enum(["PENDING", "ACTIVE", "PASSIVE"]).optional(),
});

export const employeeStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PASSIVE"], "Durum ACTIVE veya PASSIVE olmalı."),
});
