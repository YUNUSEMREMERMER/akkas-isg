import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { resetAdminPassword } from "../src/lib/admin.js";
import { Role } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();
const login = (username: string, password: string) =>
  request(app).post("/api/v1/auth/login").send({ username, password });

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe("resetAdminPassword (npm run reset-admin-password)", () => {
  it("şifre verilmezse geçici şifre üretir; eski şifre ve açık oturumlar geçersiz olur", async () => {
    const { password } = await createUser({ username: "ilhan" });
    const before = await login("ilhan", password);
    expect(before.status).toBe(200);

    const result = await resetAdminPassword("İLHAN");
    expect(result.found).toBe(true);
    expect(result.temporaryPassword).toMatch(/.{8,}/);

    expect((await login("ilhan", password)).status).toBe(401);
    const after = await login("ilhan", result.temporaryPassword!);
    expect(after.status).toBe(200);
    expect(after.body.user.mustChangePassword).toBe(true);

    const refresh = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: before.body.refreshToken });
    expect(refresh.status).toBe(401);
  });

  it("verilen şifreyi kurar ve geri döndürmez; geçersiz şifreyi reddeder", async () => {
    await createUser({ username: "erkan" });
    const result = await resetAdminPassword("erkan", "YeniSifre2026");
    expect(result).toEqual({ found: true });
    expect((await login("erkan", "YeniSifre2026")).status).toBe(200);

    await expect(resetAdminPassword("erkan", "kisa")).rejects.toThrow();
  });

  it("admin olmayan veya olmayan hesaplara dokunmaz", async () => {
    const company = await createCompany();
    const { password } = await createUser({ username: "yetkili", role: Role.COMPANY_MANAGER, companyId: company.id });

    expect(await resetAdminPassword("yetkili")).toEqual({ found: false });
    expect(await resetAdminPassword("yok")).toEqual({ found: false });
    expect((await login("yetkili", password)).status).toBe(200);
  });
});
