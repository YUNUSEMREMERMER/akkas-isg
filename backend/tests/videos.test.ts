import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { signedMediaUrl, storageRoot } from "../src/lib/storage.js";
import { Role, UserStatus, VideoStatus } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();
const VIDEO_BYTES = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256));

beforeAll(() => {
  mkdirSync(path.join(storageRoot, "videos"), { recursive: true });
  writeFileSync(path.join(storageRoot, "videos", "test.mp4"), VIDEO_BYTES);
  writeFileSync(path.join(storageRoot, ".gizli"), "x");
});
afterAll(async () => {
  rmSync(storageRoot, { recursive: true, force: true });
  await prisma.$disconnect();
});
beforeEach(resetDatabase);

async function login(username: string, password = "Sifre1234") {
  const res = await request(app).post("/api/v1/auth/login").send({ username, password });
  expect(res.status).toBe(200);
  return { authorization: `Bearer ${res.body.accessToken}` };
}

async function setup() {
  const company = await createCompany("F001");
  const { user: manager } = await createUser({ role: Role.COMPANY_MANAGER, username: "yetkili", companyId: company.id });
  const { user: emp } = await createUser({ role: Role.EMPLOYEE, username: "ali", companyId: company.id });
  await createUser({ role: Role.ADMIN, username: "admin" });
  return { company, manager, emp };
}

function createVideo(data: Partial<{ title: string; status: VideoStatus; durationSeconds: number; sortOrder: number }> = {}) {
  return prisma.video.create({
    data: { title: "Yangın Güvenliği", videoKey: "videos/test.mp4", durationSeconds: 100, ...data },
  });
}

/** Son bildirimin zamanını geriye alarak "gerçekte geçen süreyi" taklit eder. */
async function passTime(userId: string, videoId: string, seconds: number) {
  const p = await prisma.videoProgress.findUniqueOrThrow({ where: { userId_videoId: { userId, videoId } } });
  await prisma.videoProgress.update({
    where: { id: p.id },
    data: { lastHeartbeatAt: new Date(p.lastHeartbeatAt!.getTime() - seconds * 1000) },
  });
}

const heartbeat = (auth: Record<string, string>, videoId: string, positionSeconds: unknown) =>
  request(app).post(`/api/v1/my/videos/${videoId}/progress`).set(auth).send({ positionSeconds });

describe("İmzalı medya bağlantıları", () => {
  it("geçerli bağlantıyla dosya ve parça (Range) indirilir", async () => {
    const url = signedMediaUrl("videos/test.mp4");
    const full = await request(app).get(url).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(full.status).toBe(200);
    expect(Buffer.compare(full.body as Buffer, VIDEO_BYTES)).toBe(0);

    expect(full.headers["cross-origin-resource-policy"]).toBe("cross-origin");

    const part = await request(app).get(url).set("Range", "bytes=100-199");
    expect(part.status).toBe(206);
    expect(part.headers["content-range"]).toBe("bytes 100-199/1000");
  });

  it("imzası bozuk, süresi dolmuş veya imzasız bağlantı reddedilir", async () => {
    const url = signedMediaUrl("videos/test.mp4");
    expect((await request(app).get(url.replace(/sig=.{4}/, "sig=AAAA"))).status).toBe(403);
    expect((await request(app).get("/media/videos/test.mp4")).status).toBe(403);
    expect((await request(app).get(signedMediaUrl("videos/test.mp4", -1))).status).toBe(403);
    // Başka dosyanın imzasıyla erişilemez
    const other = signedMediaUrl("videos/baska.mp4").split("?")[1];
    expect((await request(app).get(`/media/videos/test.mp4?${other}`)).status).toBe(403);
  });

  it("klasör dışına çıkma ve gizli dosyalar engellenir; olmayan dosya 404", async () => {
    expect((await request(app).get("/media/videos/../.gizli?exp=1&sig=x")).status).toBe(404);
    expect((await request(app).get(signedMediaUrl(".gizli"))).status).toBe(404);
    expect((await request(app).get(signedMediaUrl("videos/yok.mp4"))).status).toBe(404);
  });
});

describe("Admin video yönetimi", () => {
  it("listeler, pasife alır, siler (arşivler); silinen video yönetilemez", async () => {
    const { emp } = await setup();
    const auth = await login("admin");
    const v1 = await createVideo({ title: "İlk Yardım", sortOrder: 1 });
    const v2 = await createVideo({ title: "Yangın Güvenliği", sortOrder: 2 });
    await prisma.videoProgress.create({ data: { userId: emp.id, videoId: v1.id, completedAt: new Date() } });

    const list = await request(app).get("/api/v1/admin/videos").set(auth);
    expect(list.body.total).toBe(2);
    expect(list.body.items[0]).toMatchObject({ title: "İlk Yardım", status: "ACTIVE", completedCount: 1, coverUrl: null });
    expect(list.body.items[0].videoKey).toBeUndefined();

    const passive = await request(app).patch(`/api/v1/admin/videos/${v2.id}/status`).set(auth).send({ status: "PASSIVE" });
    expect(passive.body.video.status).toBe("PASSIVE");
    expect((await request(app).get("/api/v1/admin/videos?status=PASSIVE").set(auth)).body.total).toBe(1);

    expect((await request(app).delete(`/api/v1/admin/videos/${v1.id}`).set(auth)).status).toBe(204);
    const archived = await prisma.video.findUniqueOrThrow({ where: { id: v1.id } });
    expect(archived).toMatchObject({ status: "ARCHIVED", archivedAt: expect.any(Date) });
    expect(await prisma.videoProgress.count({ where: { videoId: v1.id } })).toBe(1);

    expect((await request(app).get("/api/v1/admin/videos").set(auth)).body.total).toBe(1);
    expect((await request(app).patch(`/api/v1/admin/videos/${v1.id}/status`).set(auth).send({ status: "ACTIVE" })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/admin/videos/${v1.id}`).set(auth)).status).toBe(404);
  });

  it("yalnızca admin erişebilir", async () => {
    await setup();
    const v = await createVideo();
    for (const username of ["yetkili", "ali"]) {
      const auth = await login(username);
      expect((await request(app).get("/api/v1/admin/videos").set(auth)).status).toBe(403);
      expect((await request(app).delete(`/api/v1/admin/videos/${v.id}`).set(auth)).status).toBe(403);
    }
  });
});

// 1x1 piksel geçerli PNG
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6300010000050001" + "0d0a2db40000000049454e44ae426082",
  "hex",
);

describe("Admin video detayı ve düzenleme", () => {
  it("detayda tamamlayanlar firmalarına göre gruplanır, sertifika durumu görünür", async () => {
    const { emp } = await setup();
    const auth = await login("admin");
    const v = await createVideo({ title: "Yangın" });
    const other = await createCompany("B002", "Beta Ltd.");
    const { user: bEmp } = await createUser({ role: Role.EMPLOYEE, username: "beta.calisan", companyId: other.id });
    const { user: notDone } = await createUser({ role: Role.EMPLOYEE, username: "yarim", companyId: other.id });
    await prisma.videoProgress.create({ data: { userId: emp.id, videoId: v.id, completedAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.videoProgress.create({ data: { userId: bEmp.id, videoId: v.id, completedAt: new Date("2026-12-02T10:00:00Z") } });
    await prisma.videoProgress.create({ data: { userId: notDone.id, videoId: v.id, maxVerifiedSeconds: 10 } });
    const company = await prisma.company.findUniqueOrThrow({ where: { code: "F001" } });
    const manager = await prisma.user.findUniqueOrThrow({ where: { username: "yetkili" } });
    await prisma.certificate.create({
      data: {
        certificateNumber: "AKK-2026-000001", userId: emp.id, videoId: v.id, companyId: company.id, issuedById: manager.id,
        employeeFullName: "Test Kullanıcı", companyName: company.name, videoTitle: "Yangın", videoDurationSeconds: 100,
        completedAt: new Date(), issuerFullName: "Test Kullanıcı",
      },
    });

    const res = await request(app).get(`/api/v1/admin/videos/${v.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.video.title).toBe("Yangın");
    expect(res.body.totalCompleted).toBe(2);
    expect(res.body.companies.map((c: { company: { name: string } }) => c.company.name)).toEqual(["Beta Ltd.", "Örnek İnşaat A.Ş."]);
    const [beta, ornek] = res.body.companies;
    expect(beta.employees).toEqual([expect.objectContaining({ username: "beta.calisan", certificate: null })]);
    expect(ornek.employees[0]).toMatchObject({ username: "ali", certificate: { certificateNumber: "AKK-2026-000001" } });

    await prisma.video.update({ where: { id: v.id }, data: { status: VideoStatus.ARCHIVED } });
    expect((await request(app).get(`/api/v1/admin/videos/${v.id}`).set(auth)).status).toBe(404);
  });

  it("başlık güncellenir; boş başlık ve boş istek reddedilir", async () => {
    await setup();
    const auth = await login("admin");
    const v = await createVideo({ title: "Eski Başlık" });

    const ok = await request(app).patch(`/api/v1/admin/videos/${v.id}`).set(auth).send({ title: "  Yeni Başlık  " });
    expect(ok.status).toBe(200);
    expect(ok.body.video.title).toBe("Yeni Başlık");

    const empty = await request(app).patch(`/api/v1/admin/videos/${v.id}`).set(auth).send({ title: " " });
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].message).toBe("Başlık en az 2 karakter olmalı.");
    expect((await request(app).patch(`/api/v1/admin/videos/${v.id}`).set(auth).send({})).status).toBe(400);
  });

  it("kapak yüklenir ve değiştirilince eski dosya silinir; kaldırılabilir", async () => {
    await setup();
    const auth = await login("admin");
    const v = await createVideo();

    const first = await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(auth).attach("cover", PNG, "kapak.png");
    expect(first.status).toBe(200);
    expect(first.body.video.coverUrl).toMatch(/^\/media\/covers\/.+\.png\?exp=/);
    const firstKey = (await prisma.video.findUniqueOrThrow({ where: { id: v.id } })).coverImageKey!;
    expect(existsSync(path.join(storageRoot, firstKey))).toBe(true);
    expect((await request(app).get(first.body.video.coverUrl)).status).toBe(200);

    await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(auth).attach("cover", PNG, "yeni.png");
    const secondKey = (await prisma.video.findUniqueOrThrow({ where: { id: v.id } })).coverImageKey!;
    expect(secondKey).not.toBe(firstKey);
    expect(existsSync(path.join(storageRoot, firstKey))).toBe(false);

    const removed = await request(app).delete(`/api/v1/admin/videos/${v.id}/cover`).set(auth);
    expect(removed.body.video.coverUrl).toBeNull();
    expect(existsSync(path.join(storageRoot, secondKey))).toBe(false);
  });

  it("görsel olmayan dosya, çok büyük dosya ve dosyasız istek reddedilir", async () => {
    await setup();
    const auth = await login("admin");
    const v = await createVideo();

    const fake = await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(auth).attach("cover", Buffer.from("merhaba"), "kapak.jpg");
    expect(fake.status).toBe(400);
    expect(fake.body.error.code).toBe("INVALID_IMAGE");

    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    const tooBig = await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(auth).attach("cover", big, "buyuk.png");
    expect(tooBig.status).toBe(413);

    expect((await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(auth)).status).toBe(400);
    expect((await prisma.video.findUniqueOrThrow({ where: { id: v.id } })).coverImageKey).toBeNull();

    expect((await request(app).put(`/api/v1/admin/videos/${v.id}/cover`).set(await login("yetkili")).attach("cover", PNG, "k.png")).status).toBe(403);
  });
});

describe("Çalışan: video izleme", () => {
  it("yalnızca aktif videoları sırayla ve ilerleme durumuyla görür", async () => {
    await setup();
    await createVideo({ title: "B", sortOrder: 2 });
    await createVideo({ title: "A", sortOrder: 1 });
    await createVideo({ title: "Pasif", status: VideoStatus.PASSIVE });
    await createVideo({ title: "Silinmiş", status: VideoStatus.ARCHIVED });

    const res = await request(app).get("/api/v1/my/videos").set(await login("ali"));
    expect(res.body.items.map((v: { title: string }) => v.title)).toEqual(["A", "B"]);
    expect(res.body.items[0].progress).toMatchObject({ status: "NOT_STARTED", percent: 0, lastPositionSeconds: 0 });
  });

  it("detayda çalışan imzalı izleme bağlantısı döner", async () => {
    await setup();
    const v = await createVideo();
    const res = await request(app).get(`/api/v1/my/videos/${v.id}`).set(await login("ali"));
    expect(res.body.video.streamUrl).toMatch(/^\/media\/videos\/test\.mp4\?exp=\d+&sig=/);
    expect((await request(app).get(res.body.video.streamUrl).set("Range", "bytes=0-9")).status).toBe(206);
  });

  it("izleme ilerler, kaldığı yer kaydedilir, ileri sarma sayılmaz, %95'te tamamlanır", async () => {
    const { emp } = await setup();
    const v = await createVideo({ durationSeconds: 100 });
    const auth = await login("ali");

    let res = await heartbeat(auth, v.id, 0);
    expect(res.body.progress).toMatchObject({ status: "IN_PROGRESS", maxVerifiedSeconds: 0 });

    await passTime(emp.id, v.id, 15);
    res = await heartbeat(auth, v.id, 80); // ileri sarma denemesi
    expect(res.body.progress).toMatchObject({ lastPositionSeconds: 80, percent: 16 });
    expect(res.body.progress.maxVerifiedSeconds).toBeCloseTo(16.5, 0); // 15 sn × 1,1

    await passTime(emp.id, v.id, 15);
    res = await heartbeat(auth, v.id, 30); // geri döndü, normal izliyor
    expect(res.body.progress.maxVerifiedSeconds).toBe(30);

    // Uygulama kapanıp açıldı: detay kaldığı yeri döner
    const detail = await request(app).get(`/api/v1/my/videos/${v.id}`).set(auth);
    expect(detail.body.video.progress.lastPositionSeconds).toBe(30);

    for (const pos of [45, 60, 75, 90, 95]) {
      await passTime(emp.id, v.id, 15);
      res = await heartbeat(auth, v.id, pos);
    }
    expect(res.body.progress).toMatchObject({ status: "COMPLETED", percent: 100, completedAt: expect.any(String) });

    const list = await request(app).get("/api/v1/my/videos").set(auth);
    expect(list.body.items[0].progress.status).toBe("COMPLETED");
  });

  it("eşzamanlı bildirimler tek kayıtta toplanır ve hata vermez", async () => {
    const { emp } = await setup();
    const v = await createVideo();
    const auth = await login("ali");
    const results = await Promise.all([0, 1, 2, 3, 4].map((p) => heartbeat(auth, v.id, p)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await prisma.videoProgress.count({ where: { userId: emp.id, videoId: v.id } })).toBe(1);
  });

  it("pasif video görünmez ve izlenemez; tekrar aktif olunca ilerleme korunur", async () => {
    const { emp } = await setup();
    const v = await createVideo();
    const auth = await login("ali");
    await heartbeat(auth, v.id, 0);
    await passTime(emp.id, v.id, 15);
    await heartbeat(auth, v.id, 15);

    await prisma.video.update({ where: { id: v.id }, data: { status: VideoStatus.PASSIVE } });
    expect((await request(app).get("/api/v1/my/videos").set(auth)).body.items).toHaveLength(0);
    expect((await request(app).get(`/api/v1/my/videos/${v.id}`).set(auth)).status).toBe(404);
    expect((await heartbeat(auth, v.id, 20)).status).toBe(404);

    await prisma.video.update({ where: { id: v.id }, data: { status: VideoStatus.ACTIVE } });
    const detail = await request(app).get(`/api/v1/my/videos/${v.id}`).set(auth);
    expect(detail.body.video.progress).toMatchObject({ lastPositionSeconds: 15, maxVerifiedSeconds: 15 });
  });

  it("geçersiz konum reddedilir; çalışan dışındaki roller izleme uç noktalarını kullanamaz", async () => {
    await setup();
    const v = await createVideo();
    const auth = await login("ali");
    expect((await heartbeat(auth, v.id, -1)).status).toBe(400);
    expect((await heartbeat(auth, v.id, "abc")).status).toBe(400);
    expect((await request(app).get("/api/v1/my/videos").set(await login("yetkili"))).status).toBe(403);
  });
});

describe("Firma yetkilisi: çalışan ilerlemesi", () => {
  it("aktif videoları ve çalışanın tamamladığı arşivlenmiş videoyu durumuyla gösterir", async () => {
    const { emp } = await setup();
    const active = await createVideo({ title: "Aktif", sortOrder: 1 });
    const archived = await createVideo({ title: "Kaldırılan", status: VideoStatus.ARCHIVED, sortOrder: 2 });
    await createVideo({ title: "Hiç izlenmemiş arşiv", status: VideoStatus.ARCHIVED });
    await prisma.videoProgress.create({
      data: { userId: emp.id, videoId: archived.id, maxVerifiedSeconds: 100, completedAt: new Date() },
    });
    await prisma.videoProgress.create({ data: { userId: emp.id, videoId: active.id, maxVerifiedSeconds: 40 } });

    const res = await request(app).get(`/api/v1/company/employees/${emp.id}/progress`).set(await login("yetkili"));
    expect(res.status).toBe(200);
    expect(res.body.employee.username).toBe("ali");
    expect(res.body.videos.map((v: { title: string; status: string; progress: { status: string; percent: number } }) =>
      [v.title, v.status, v.progress.status, v.progress.percent])).toEqual([
      ["Aktif", "ACTIVE", "IN_PROGRESS", 40],
      ["Kaldırılan", "ARCHIVED", "COMPLETED", 100],
    ]);
  });

  it("başka firmanın çalışanının ilerlemesi görülemez", async () => {
    const { emp } = await setup();
    const other = await createCompany("F002");
    await createUser({ role: Role.COMPANY_MANAGER, username: "diger", companyId: other.id });
    const res = await request(app).get(`/api/v1/company/employees/${emp.id}/progress`).set(await login("diger"));
    expect(res.status).toBe(404);
  });

  it("pasif çalışanın ilerlemesi de görülebilir", async () => {
    const { emp } = await setup();
    await prisma.user.update({ where: { id: emp.id }, data: { status: UserStatus.PASSIVE } });
    const res = await request(app).get(`/api/v1/company/employees/${emp.id}/progress`).set(await login("yetkili"));
    expect(res.status).toBe(200);
  });
});
