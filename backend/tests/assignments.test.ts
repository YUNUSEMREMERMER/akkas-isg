import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { Role, TrainingStatus } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function login(username: string) {
  const res = await request(app).post("/api/v1/auth/login").send({ username, password: "Sifre1234" });
  expect(res.status).toBe(200);
  return { authorization: `Bearer ${res.body.accessToken}` };
}

/** İki firma (yetkili + çalışan), bir admin ve atanmamış iki eğitim */
async function setup() {
  const f1 = await createCompany("F001", "Birinci İnşaat");
  const f2 = await createCompany("F002", "İkinci Yapı");
  await createUser({ role: Role.COMPANY_MANAGER, username: "yetkili1", companyId: f1.id, firstName: "Ayşe", lastName: "Kaya" });
  const { user: ali } = await createUser({ role: Role.EMPLOYEE, username: "ali", companyId: f1.id });
  await createUser({ role: Role.EMPLOYEE, username: "veli", companyId: f2.id });
  await createUser({ role: Role.ADMIN, username: "admin" });
  const training = (title: string, sortOrder: number) =>
    prisma.training.create({
      data: { title, sortOrder, videos: { create: { title: "Bölüm 1", videoKey: "videos/x.mp4", durationSeconds: 100, position: 0 } } },
      include: { videos: true },
    });
  const yangin = await training("Yangın", 1);
  const ilkYardim = await training("İlk Yardım", 2);
  return {
    f1,
    f2,
    ali,
    yangin,
    ilkYardim,
    admin: await login("admin"),
    yetkili: await login("yetkili1"),
    aliAuth: await login("ali"),
    veliAuth: await login("veli"),
  };
}

const myTitles = async (auth: { authorization: string }) =>
  ((await request(app).get("/api/v1/my/trainings").set(auth)).body.items as { title: string }[]).map((t) => t.title);

describe("Firma–eğitim ataması", () => {
  it("atanmamış eğitimi çalışan hiçbir yoldan göremez; atanınca yalnızca o firma görür", async () => {
    const { f1, yangin, admin, aliAuth, veliAuth } = await setup();

    expect(await myTitles(aliAuth)).toEqual([]);
    expect((await request(app).get(`/api/v1/my/trainings/${yangin.id}`).set(aliAuth)).status).toBe(404);
    expect((await request(app).get(`/api/v1/my/videos/${yangin.videos[0]!.id}`).set(aliAuth)).status).toBe(404);
    expect(
      (await request(app).post(`/api/v1/my/videos/${yangin.videos[0]!.id}/progress`).set(aliAuth).send({ positionSeconds: 5 })).status,
    ).toBe(404);

    const put = await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [f1.id] });
    expect(put.status).toBe(200);

    expect(await myTitles(aliAuth)).toEqual(["Yangın"]);
    expect((await request(app).get(`/api/v1/my/videos/${yangin.videos[0]!.id}`).set(aliAuth)).status).toBe(200);
    expect(await myTitles(veliAuth)).toEqual([]);
  });

  it("eğitimin firmaları: tüm firmalar, atanma durumu ve aktif yetkili; liste tamamen değiştirilir", async () => {
    const { f1, f2, yangin, admin } = await setup();
    const me = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });

    const empty = await request(app).get(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin);
    expect(empty.status).toBe(200);
    expect(empty.body.items).toEqual([
      { id: f1.id, code: "F001", name: "Birinci İnşaat", manager: { firstName: "Ayşe", lastName: "Kaya" }, assigned: false, assignedAt: null },
      { id: f2.id, code: "F002", name: "İkinci Yapı", manager: null, assigned: false, assignedAt: null },
    ]);

    const both = await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [f1.id, f2.id, f1.id] });
    expect(both.body.items.map((c: { assigned: boolean }) => c.assigned)).toEqual([true, true]);
    const row = await prisma.companyTraining.findUniqueOrThrow({ where: { companyId_trainingId: { companyId: f1.id, trainingId: yangin.id } } });
    expect(row.assignedById).toBe(me.id);

    // Zaten atanmış olanın atanma tarihi değişmez
    const only2 = await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [f2.id] });
    expect(only2.body.items.map((c: { assigned: boolean }) => c.assigned)).toEqual([false, true]);
    expect(new Date(only2.body.items[1].assignedAt).getTime()).toBe(new Date(both.body.items[1].assignedAt).getTime());

    const list = await request(app).get("/api/v1/admin/trainings").set(admin);
    expect(list.body.items.map((t: { title: string; companyCount: number }) => [t.title, t.companyCount])).toEqual([
      ["Yangın", 1],
      ["İlk Yardım", 0],
    ]);
  });

  it("firmanın eğitimleri: silinmiş eğitimler listelenmez; liste tamamen değiştirilir", async () => {
    const { f1, yangin, ilkYardim, admin, aliAuth } = await setup();
    await prisma.training.create({ data: { title: "Silinmiş", status: TrainingStatus.ARCHIVED, archivedAt: new Date() } });

    const get = await request(app).get(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin);
    expect(get.status).toBe(200);
    expect(get.body.items).toEqual([
      { id: yangin.id, title: "Yangın", status: "ACTIVE", videoCount: 1, assigned: false, assignedAt: null },
      { id: ilkYardim.id, title: "İlk Yardım", status: "ACTIVE", videoCount: 1, assigned: false, assignedAt: null },
    ]);

    const all = await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin).send({ trainingIds: [yangin.id, ilkYardim.id] });
    expect(all.body.items.every((t: { assigned: boolean }) => t.assigned)).toBe(true);
    expect(await myTitles(aliAuth)).toEqual(["Yangın", "İlk Yardım"]);

    await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin).send({ trainingIds: [ilkYardim.id] });
    expect(await myTitles(aliAuth)).toEqual(["İlk Yardım"]);

    await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin).send({ trainingIds: [] });
    expect(await myTitles(aliAuth)).toEqual([]);
  });

  it("atama kaldırılınca tamamlanma ve sertifika geçerli kalır; yetkili sertifikayı yine oluşturabilir", async () => {
    const { f1, ali, yangin, admin, yetkili, aliAuth } = await setup();
    await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [f1.id] });
    const completedAt = new Date("2026-12-20T09:00:00Z");
    await prisma.videoProgress.create({ data: { userId: ali.id, videoId: yangin.videos[0]!.id, maxVerifiedSeconds: 100, completedAt } });
    await prisma.trainingCompletion.create({ data: { userId: ali.id, trainingId: yangin.id, completedAt } });

    await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [] });

    expect(await myTitles(aliAuth)).toEqual([]);
    const progress = await request(app).get(`/api/v1/company/employees/${ali.id}/progress`).set(yetkili);
    expect(progress.body.trainings.map((t: { title: string }) => t.title)).toEqual(["Yangın"]);
    expect((await request(app).get("/api/v1/company/certificates/pending").set(yetkili)).body.total).toBe(1);

    const issued = await request(app)
      .post("/api/v1/company/certificates")
      .set(yetkili)
      .send({ items: [{ employeeId: ali.id, trainingId: yangin.id }] });
    expect(issued.status).toBe(201);
    expect((await request(app).get("/api/v1/my/certificates").set(aliAuth)).body.items).toHaveLength(1);
  });

  it("yetkilinin çalışan ilerleme ekranında yalnızca firmaya atanmış eğitimler görünür", async () => {
    const { f1, ali, yangin, admin, yetkili } = await setup();
    await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [f1.id] });
    const progress = await request(app).get(`/api/v1/company/employees/${ali.id}/progress`).set(yetkili);
    expect(progress.body.trainings.map((t: { title: string }) => t.title)).toEqual(["Yangın"]);
  });

  it("geçersiz istekler ve yetkisiz erişim reddedilir", async () => {
    const { f1, yangin, admin, yetkili } = await setup();
    const unknown = "00000000-0000-4000-8000-000000000000";

    expect((await request(app).get(`/api/v1/admin/trainings/${unknown}/companies`).set(admin)).status).toBe(404);
    expect((await request(app).get(`/api/v1/admin/companies/${unknown}/trainings`).set(admin)).status).toBe(404);
    expect((await request(app).put(`/api/v1/admin/trainings/${yangin.id}/companies`).set(admin).send({ companyIds: [unknown] })).status).toBe(400);
    expect((await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin).send({ trainingIds: ["x"] })).status).toBe(400);
    expect((await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(admin).send({})).status).toBe(400);
    expect((await request(app).get(`/api/v1/admin/trainings/${yangin.id}/companies`).set(yetkili)).status).toBe(403);
    expect((await request(app).put(`/api/v1/admin/companies/${f1.id}/trainings`).set(yetkili).send({ trainingIds: [] })).status).toBe(403);
    expect(await prisma.companyTraining.count()).toBe(0);
  });
});
