import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { storageRoot } from "../src/lib/storage.js";
import { Role, UserStatus, VideoStatus } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();
const YEAR = Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Istanbul", year: "numeric" }).format(new Date()));

beforeEach(resetDatabase);
afterAll(async () => {
  rmSync(storageRoot, { recursive: true, force: true });
  await prisma.$disconnect();
});

async function login(username: string) {
  const res = await request(app).post("/api/v1/auth/login").send({ username, password: "Sifre1234" });
  expect(res.status).toBe(200);
  return { authorization: `Bearer ${res.body.accessToken}` };
}

async function setup() {
  const company = await createCompany("F001", "Işıklar İnşaat A.Ş.");
  await createUser({ role: Role.COMPANY_MANAGER, username: "yetkili", companyId: company.id });
  const employee = async (username: string, status: UserStatus = UserStatus.ACTIVE) =>
    (await createUser({ role: Role.EMPLOYEE, username, companyId: company.id, status })).user;
  const video = (title: string, status: VideoStatus = VideoStatus.ACTIVE) =>
    prisma.video.create({ data: { title, videoKey: "videos/x.mp4", durationSeconds: 754, status } });
  const complete = (userId: string, videoId: string, completedAt = new Date("2026-12-08T09:00:00Z")) =>
    prisma.videoProgress.create({ data: { userId, videoId, maxVerifiedSeconds: 754, completedAt } });
  return { company, employee, video, complete, manager: await login("yetkili") };
}

const issue = (auth: Record<string, string>, items: { employeeId: string; videoId: string }[]) =>
  request(app).post("/api/v1/company/certificates").set(auth).send({ items });

async function download(url: string) {
  return request(app)
    .get(url)
    .buffer(true)
    .parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
}

describe("Sertifika oluşturma (firma yetkilisi)", () => {
  it("bekleyenleri listeler, sertifika oluşturur, PDF indirilebilir", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const fire = await video("Yangın Güvenliği");
    await video("Tamamlanmamış");
    await complete(ali.id, fire.id);

    const pending = await request(app).get("/api/v1/company/certificates/pending").set(manager);
    expect(pending.body.total).toBe(1);
    expect(pending.body.items[0]).toMatchObject({
      employee: { id: ali.id, username: "ali" },
      video: { id: fire.id, title: "Yangın Güvenliği" },
    });
    expect((await request(app).get("/api/v1/company/employees/summary").set(manager)).body.pendingCertificates).toBe(1);

    const res = await issue(manager, [{ employeeId: ali.id, videoId: fire.id }]);
    expect(res.status).toBe(201);
    const cert = res.body.certificates[0];
    expect(cert).toMatchObject({
      certificateNumber: `AKK-${YEAR}-000001`,
      employeeId: ali.id,
      videoId: fire.id,
      employeeFullName: "Test Kullanıcı",
      companyName: "Işıklar İnşaat A.Ş.",
      videoTitle: "Yangın Güvenliği",
      videoDurationSeconds: 754,
      issuerFullName: "Test Kullanıcı",
      completedAt: "2026-12-08T09:00:00.000Z",
    });
    expect(cert.pdfUrl).toMatch(/^\/media\/certificates\/.+\.pdf\?exp=/);

    const pdf = await download(cert.pdfUrl);
    expect(pdf.status).toBe(200);
    expect(pdf.headers["content-type"]).toBe("application/pdf");
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");

    expect((await request(app).get("/api/v1/company/certificates/pending").set(manager)).body.total).toBe(0);
    expect((await request(app).get("/api/v1/company/employees/summary").set(manager)).body.pendingCertificates).toBe(0);
  });

  it("toplu oluşturmada numaralar sıralı ve kesintisizdir; tekrarlanan seçim tek sayılır", async () => {
    const { employee, video, complete, manager } = await setup();
    const [a, b] = [await employee("ayse"), await employee("burak")];
    const [v1, v2] = [await video("İlk Yardım"), await video("KKD Kullanımı")];
    for (const [u, v] of [[a, v1], [a, v2], [b, v1]] as const) await complete(u.id, v.id);

    const res = await issue(manager, [
      { employeeId: a.id, videoId: v1.id },
      { employeeId: a.id, videoId: v2.id },
      { employeeId: b.id, videoId: v1.id },
      { employeeId: a.id, videoId: v1.id },
    ]);
    expect(res.status).toBe(201);
    expect(res.body.certificates.map((c: { certificateNumber: string }) => c.certificateNumber)).toEqual([
      `AKK-${YEAR}-000001`,
      `AKK-${YEAR}-000002`,
      `AKK-${YEAR}-000003`,
    ]);

    const next = await employee("can");
    await complete(next.id, v2.id);
    const again = await issue(manager, [{ employeeId: next.id, videoId: v2.id }]);
    expect(again.body.certificates[0].certificateNumber).toBe(`AKK-${YEAR}-000004`);
  });

  it("biri bile uygun değilse hiçbiri oluşturulmaz ve sorunlular listelenir", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const [v1, v2] = [await video("A"), await video("B")];
    await complete(ali.id, v1.id);

    const res = await issue(manager, [
      { employeeId: ali.id, videoId: v1.id },
      { employeeId: ali.id, videoId: v2.id },
    ]);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CERTIFICATE_NOT_ALLOWED");
    expect(res.body.error.message).toBe("Çalışan bu eğitimi henüz tamamlamadı.");
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ employeeId: ali.id, videoId: v2.id, code: "NOT_COMPLETED" }),
    ]);
    expect(await prisma.certificate.count()).toBe(0);

    await issue(manager, [{ employeeId: ali.id, videoId: v1.id }]);
    const dup = await issue(manager, [{ employeeId: ali.id, videoId: v1.id }]);
    expect(dup.body.error.details[0].code).toBe("ALREADY_ISSUED");
  });

  it("aynı sertifika için eşzamanlı iki istekten yalnızca biri başarılı olur", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const v = await video("A");
    await complete(ali.id, v.id);
    const results = await Promise.all([1, 2, 3].map(() => issue(manager, [{ employeeId: ali.id, videoId: v.id }])));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await prisma.certificate.count()).toBe(1);
  });

  it("silinmiş videoyu tamamlamış çalışana ve pasif çalışana sertifika oluşturulabilir", async () => {
    const { employee, video, complete, manager } = await setup();
    const left = await employee("ayrilan", UserStatus.PASSIVE);
    const archived = await video("Kaldırılan Eğitim", VideoStatus.ARCHIVED);
    await complete(left.id, archived.id);

    const res = await issue(manager, [{ employeeId: left.id, videoId: archived.id }]);
    expect(res.status).toBe(201);
    expect(res.body.certificates[0].videoTitle).toBe("Kaldırılan Eğitim");
  });

  it("sertifika bilgileri sabittir: video adı veya firma unvanı sonradan değişse de sertifika değişmez", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const v = await video("Eski Ad");
    await complete(ali.id, v.id);
    const { body } = await issue(manager, [{ employeeId: ali.id, videoId: v.id }]);

    await prisma.video.update({ where: { id: v.id }, data: { title: "Yeni Ad" } });
    await prisma.company.updateMany({ data: { name: "Yeni Unvan A.Ş." } });
    const detail = await request(app).get(`/api/v1/company/certificates/${body.certificates[0].id}`).set(manager);
    expect(detail.body.certificate).toMatchObject({ videoTitle: "Eski Ad", companyName: "Işıklar İnşaat A.Ş." });
  });

  it("PDF dosyası kaybolursa detay istendiğinde yeniden üretilir", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const v = await video("A");
    await complete(ali.id, v.id);
    const { body } = await issue(manager, [{ employeeId: ali.id, videoId: v.id }]);
    const file = path.join(storageRoot, "certificates", `${body.certificates[0].id}.pdf`);
    expect(existsSync(file)).toBe(true);

    rmSync(file);
    const detail = await request(app).get(`/api/v1/company/certificates/${body.certificates[0].id}`).set(manager);
    expect(detail.status).toBe(200);
    expect(existsSync(file)).toBe(true);
  });

  it("listeleme ve arama", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const [v1, v2] = [await video("Yangın Güvenliği"), await video("İlk Yardım")];
    await complete(ali.id, v1.id);
    await complete(ali.id, v2.id);
    await issue(manager, [{ employeeId: ali.id, videoId: v1.id }, { employeeId: ali.id, videoId: v2.id }]);

    const all = await request(app).get("/api/v1/company/certificates").set(manager);
    expect(all.body.total).toBe(2);
    const search = await request(app).get("/api/v1/company/certificates?search=yang").set(manager);
    expect(search.body.items.map((c: { videoTitle: string }) => c.videoTitle)).toEqual(["Yangın Güvenliği"]);
    const byVideo = await request(app).get(`/api/v1/company/certificates?videoId=${v2.id}`).set(manager);
    expect(byVideo.body.total).toBe(1);
  });

  it("çalışan ilerleme ekranında sertifika bilgisi görünür", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const v = await video("A");
    await complete(ali.id, v.id);

    const before = await request(app).get(`/api/v1/company/employees/${ali.id}/progress`).set(manager);
    expect(before.body.videos[0]).toMatchObject({ progress: { status: "COMPLETED" }, certificate: null });

    const { body } = await issue(manager, [{ employeeId: ali.id, videoId: v.id }]);
    const after = await request(app).get(`/api/v1/company/employees/${ali.id}/progress`).set(manager);
    expect(after.body.videos[0].certificate).toMatchObject({
      id: body.certificates[0].id,
      certificateNumber: `AKK-${YEAR}-000001`,
    });
  });

  it("firma izolasyonu: başka firmanın çalışanına sertifika verilemez, sertifikası görülemez", async () => {
    const { employee, video, complete, manager } = await setup();
    const other = await createCompany("F002", "Diğer Ltd.");
    await createUser({ role: Role.COMPANY_MANAGER, username: "diger", companyId: other.id });
    const { user: foreign } = await createUser({ role: Role.EMPLOYEE, username: "yabanci", companyId: other.id });
    const ali = await employee("ali");
    const v = await video("A");
    await complete(foreign.id, v.id);
    await complete(ali.id, v.id);

    const res = await issue(manager, [{ employeeId: foreign.id, videoId: v.id }]);
    expect(res.body.error.details[0].code).toBe("EMPLOYEE_NOT_FOUND");

    const { body } = await issue(manager, [{ employeeId: ali.id, videoId: v.id }]);
    const otherManager = await login("diger");
    expect((await request(app).get(`/api/v1/company/certificates/${body.certificates[0].id}`).set(otherManager)).status).toBe(404);
    expect((await request(app).get("/api/v1/company/certificates").set(otherManager)).body.total).toBe(0);
    expect((await request(app).get("/api/v1/company/certificates/pending").set(otherManager)).body.total).toBe(1);
  });

  it("geçersiz istekler reddedilir", async () => {
    const { manager } = await setup();
    expect((await request(app).post("/api/v1/company/certificates").set(manager).send({ items: [] })).status).toBe(400);
    expect((await request(app).post("/api/v1/company/certificates").set(manager).send({ items: [{ employeeId: "x", videoId: "y" }] })).status).toBe(400);
  });
});

describe("Sertifikalarım (çalışan)", () => {
  it("sertifika bekleme durumu, sertifika listesi ve PDF", async () => {
    const { employee, video, complete, manager } = await setup();
    const ali = await employee("ali");
    const bob = await employee("bob");
    const v = await video("Yangın Güvenliği");
    await complete(ali.id, v.id);
    await complete(bob.id, v.id);
    const aliAuth = await login("ali");

    const waiting = await request(app).get("/api/v1/my/videos").set(aliAuth);
    expect(waiting.body.items[0]).toMatchObject({ progress: { status: "COMPLETED" }, certificate: null });
    expect((await request(app).get("/api/v1/my/certificates").set(aliAuth)).body.items).toEqual([]);

    const { body } = await issue(manager, [
      { employeeId: ali.id, videoId: v.id },
      { employeeId: bob.id, videoId: v.id },
    ]);
    const [aliCert, bobCert] = body.certificates;

    const list = await request(app).get("/api/v1/my/certificates").set(aliAuth);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ id: aliCert.id, videoTitle: "Yangın Güvenliği", pdfUrl: expect.any(String) });

    const detail = await request(app).get(`/api/v1/my/certificates/${aliCert.id}`).set(aliAuth);
    expect((await download(detail.body.certificate.pdfUrl)).status).toBe(200);

    const videos = await request(app).get(`/api/v1/my/videos/${v.id}`).set(aliAuth);
    expect(videos.body.video.certificate).toMatchObject({ id: aliCert.id });

    // Başka çalışanın sertifikası görülemez
    expect((await request(app).get(`/api/v1/my/certificates/${bobCert.id}`).set(aliAuth)).status).toBe(404);
  });

  it("roller kendi uç noktalarıyla sınırlıdır", async () => {
    const { employee, manager } = await setup();
    await employee("ali");
    const aliAuth = await login("ali");
    expect((await request(app).get("/api/v1/company/certificates").set(aliAuth)).status).toBe(403);
    expect((await request(app).post("/api/v1/company/certificates").set(aliAuth).send({ items: [] })).status).toBe(403);
    expect((await request(app).get("/api/v1/my/certificates").set(manager)).status).toBe(403);
  });
});
