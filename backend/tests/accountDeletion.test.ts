import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { Role } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function login(username: string) {
  const res = await request(app).post("/api/v1/auth/login").send({ username, password: "Sifre1234" });
  expect(res.status).toBe(200);
  return res.body as { accessToken: string; refreshToken: string };
}

/** Bir eğitimi tamamlamış ve sertifikası verilmiş, bir eğitimi yarıda kalmış çalışan */
async function setup() {
  const company = await createCompany();
  const { user: manager } = await createUser({ role: Role.COMPANY_MANAGER, username: "yetkili", companyId: company.id });
  const { user: ali } = await createUser({ role: Role.EMPLOYEE, username: "ali", companyId: company.id, firstName: "Ali", lastName: "Veli" });
  const video = (title: string) =>
    prisma.training.create({
      data: {
        title,
        videos: { create: { title: "Bölüm 1", videoKey: "videos/x.mp4", durationSeconds: 100, position: 0 } },
        companies: { create: { companyId: company.id } },
      },
      include: { videos: true },
    });
  const yangin = await video("Yangın");
  const ilkYardim = await video("İlk Yardım");
  const at = new Date("2026-12-20T09:00:00Z");
  await prisma.videoProgress.create({ data: { userId: ali.id, videoId: yangin.videos[0]!.id, maxVerifiedSeconds: 100, completedAt: at } });
  await prisma.videoProgress.create({ data: { userId: ali.id, videoId: ilkYardim.videos[0]!.id, maxVerifiedSeconds: 30 } });
  await prisma.trainingCompletion.create({ data: { userId: ali.id, trainingId: yangin.id, completedAt: at } });
  await prisma.certificate.create({
    data: {
      certificateNumber: "AKK-2026-000001",
      userId: ali.id,
      trainingId: yangin.id,
      companyId: company.id,
      issuedById: manager.id,
      employeeFullName: "Ali Veli",
      companyName: company.name,
      trainingTitle: "Yangın",
      trainingDurationSeconds: 100,
      completedAt: at,
      issuerFullName: "Ayşe Kaya",
    },
  });
  return { company, ali };
}

describe("Hesap silme (DELETE /auth/me)", () => {
  it("çalışan şifresiyle hesabını siler; ilerleme ve oturumlar silinir, sertifika firmanın kaydı olarak kalır", async () => {
    const { company, ali } = await setup();
    const tokens = await login("ali");
    const auth = { authorization: `Bearer ${tokens.accessToken}` };

    const res = await request(app).delete("/api/v1/auth/me").set(auth).send({ password: "Sifre1234" });
    expect(res.status).toBe(204);

    expect(await prisma.user.findUnique({ where: { id: ali.id } })).toBeNull();
    expect(await prisma.videoProgress.count()).toBe(0);
    expect(await prisma.trainingCompletion.count()).toBe(0);
    expect(await prisma.refreshToken.count({ where: { userId: ali.id } })).toBe(0);

    const cert = await prisma.certificate.findUniqueOrThrow({ where: { certificateNumber: "AKK-2026-000001" } });
    expect(cert).toMatchObject({ userId: null, employeeFullName: "Ali Veli", companyId: company.id });

    // Eski oturum artık işe yaramaz
    expect((await request(app).get("/api/v1/auth/me").set(auth)).status).toBe(401);
    expect((await request(app).post("/api/v1/auth/refresh").send({ refreshToken: tokens.refreshToken })).status).toBe(401);

    // Yetkili sertifikayı listede görmeye devam eder
    const yetkili = await login("yetkili");
    const list = await request(app).get("/api/v1/company/certificates").set({ authorization: `Bearer ${yetkili.accessToken}` });
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ employeeFullName: "Ali Veli", employeeId: null });

    // Kullanıcı adı yeniden kullanılabilir
    const again = await request(app)
      .post("/api/v1/auth/register")
      .send({ companyCode: company.code, username: "ali", firstName: "Ali", lastName: "Veli", password: "YeniSifre123" });
    expect(again.status).toBe(201);
  });

  it("yanlış şifrede hiçbir şey silinmez", async () => {
    const { ali } = await setup();
    const { accessToken } = await login("ali");
    const res = await request(app).delete("/api/v1/auth/me").set({ authorization: `Bearer ${accessToken}` }).send({ password: "Yanlis1234" });
    expect(res.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { id: ali.id } })).not.toBeNull();
    expect(await prisma.videoProgress.count()).toBe(2);
  });

  it("yetkili ve admin hesapları uygulamadan silinemez", async () => {
    await setup();
    await createUser({ role: Role.ADMIN, username: "admin" });
    for (const username of ["yetkili", "admin"]) {
      const { accessToken } = await login(username);
      const res = await request(app).delete("/api/v1/auth/me").set({ authorization: `Bearer ${accessToken}` }).send({ password: "Sifre1234" });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("ACCOUNT_DELETE_NOT_ALLOWED");
    }
    expect(await prisma.user.count()).toBe(3);
  });

  it("şifresiz istek ve oturumsuz istek reddedilir", async () => {
    await setup();
    const { accessToken } = await login("ali");
    expect((await request(app).delete("/api/v1/auth/me").set({ authorization: `Bearer ${accessToken}` }).send({})).status).toBe(400);
    expect((await request(app).delete("/api/v1/auth/me").send({ password: "Sifre1234" })).status).toBe(401);
  });
});
