import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import { env } from "../src/config/env.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { signedMediaUrl, storageRoot } from "../src/lib/storage.js";
import { Role, TrainingStatus, UserStatus } from "../src/generated/prisma/enums.js";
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

type TrainingData = Partial<{ title: string; status: TrainingStatus; sortOrder: number }>;

/**
 * Eğitim ve videolarını oluşturur; videolar verilen sırayla (position 0, 1, ...) eklenir.
 * Eğitim o an var olan bütün firmalara atanır (atama testleri bunu kendileri değiştirir).
 */
async function createTraining(data: TrainingData = {}, videos: { title?: string; durationSeconds?: number }[] = [{}]) {
  const training = await prisma.training.create({ data: { title: "Yangın Güvenliği", ...data } });
  const companies = await prisma.company.findMany({ select: { id: true } });
  await prisma.companyTraining.createMany({ data: companies.map((c) => ({ companyId: c.id, trainingId: training.id })) });
  const created = [];
  for (const [position, v] of videos.entries()) {
    created.push(
      await prisma.video.create({
        data: {
          trainingId: training.id,
          title: v.title ?? `Bölüm ${position + 1}`,
          videoKey: "videos/test.mp4",
          durationSeconds: v.durationSeconds ?? 100,
          position,
        },
      }),
    );
  }
  return { training, videos: created };
}

/** Tek videolu eğitim: video döner (eğitim kimliği video.trainingId). */
async function createVideo(data: TrainingData & { durationSeconds?: number } = {}) {
  const { durationSeconds, ...training } = data;
  return (await createTraining(training, [{ durationSeconds }])).videos[0]!;
}

const complete = (userId: string, videoId: string, completedAt = new Date()) =>
  prisma.videoProgress.create({ data: { userId, videoId, maxVerifiedSeconds: 100, lastPositionSeconds: 100, completedAt } });

/** Videoyu baştan sona, gerçek süre geçiyormuş gibi izler. */
async function watchAll(auth: Record<string, string>, userId: string, videoId: string, durationSeconds = 100) {
  let res = await heartbeat(auth, videoId, 0);
  for (let pos = 15; res.body.progress?.status !== "COMPLETED"; pos = Math.min(pos + 15, durationSeconds)) {
    await passTime(userId, videoId, 15);
    res = await heartbeat(auth, videoId, pos);
    if (res.status !== 200) return res;
  }
  return res;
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

describe("Admin eğitim yönetimi", () => {
  it("listeler, pasife alır, siler (arşivler); silinen eğitim yönetilemez", async () => {
    const { emp } = await setup();
    const auth = await login("admin");
    const { training: t1, videos: v1 } = await createTraining({ title: "İlk Yardım", sortOrder: 1 }, [{ durationSeconds: 60 }, { durationSeconds: 40 }]);
    const { training: t2 } = await createTraining({ title: "Yangın Güvenliği", sortOrder: 2 });
    await prisma.trainingCompletion.create({ data: { userId: emp.id, trainingId: t1.id, completedAt: new Date() } });
    await prisma.video.update({ where: { id: v1[1]!.id }, data: { archivedAt: new Date() } });

    const list = await request(app).get("/api/v1/admin/trainings").set(auth);
    expect(list.body.total).toBe(2);
    expect(list.body.items[0]).toMatchObject({
      title: "İlk Yardım", status: "ACTIVE", completedCount: 1, coverUrl: null, videoCount: 1, durationSeconds: 60,
    });

    const passive = await request(app).patch(`/api/v1/admin/trainings/${t2.id}/status`).set(auth).send({ status: "PASSIVE" });
    expect(passive.body.training.status).toBe("PASSIVE");
    expect((await request(app).get("/api/v1/admin/trainings?status=PASSIVE").set(auth)).body.total).toBe(1);

    expect((await request(app).delete(`/api/v1/admin/trainings/${t1.id}`).set(auth)).status).toBe(204);
    const archived = await prisma.training.findUniqueOrThrow({ where: { id: t1.id } });
    expect(archived).toMatchObject({ status: "ARCHIVED", archivedAt: expect.any(Date) });
    expect(await prisma.trainingCompletion.count({ where: { trainingId: t1.id } })).toBe(1);

    expect((await request(app).get("/api/v1/admin/trainings").set(auth)).body.total).toBe(1);
    expect((await request(app).patch(`/api/v1/admin/trainings/${t1.id}/status`).set(auth).send({ status: "ACTIVE" })).status).toBe(404);
    expect((await request(app).delete(`/api/v1/admin/trainings/${t1.id}`).set(auth)).status).toBe(404);
    // Silinen eğitimin videoları da yönetilemez
    expect((await request(app).patch(`/api/v1/admin/videos/${v1[0]!.id}`).set(auth).send({ title: "Yeni" })).status).toBe(404);
  });

  it("yalnızca admin erişebilir", async () => {
    await setup();
    const v = await createVideo();
    for (const username of ["yetkili", "ali"]) {
      const auth = await login(username);
      expect((await request(app).get("/api/v1/admin/trainings").set(auth)).status).toBe(403);
      expect((await request(app).delete(`/api/v1/admin/trainings/${v.trainingId}`).set(auth)).status).toBe(403);
      expect((await request(app).delete(`/api/v1/admin/videos/${v.id}`).set(auth)).status).toBe(403);
    }
  });
});

// 1x1 piksel geçerli PNG
const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6300010000050001" + "0d0a2db40000000049454e44ae426082",
  "hex",
);

describe("Admin eğitim detayı ve düzenleme", () => {
  it("detayda videolar sırasıyla, tamamlayanlar firmalarına göre gruplanmış görünür", async () => {
    const { emp, manager, company } = await setup();
    const auth = await login("admin");
    const { training, videos } = await createTraining({ title: "Yangın" }, [{ title: "Giriş", durationSeconds: 30 }, { title: "Söndürücüler", durationSeconds: 70 }]);
    const other = await createCompany("B002", "Beta Ltd.");
    const { user: bEmp } = await createUser({ role: Role.EMPLOYEE, username: "beta.calisan", companyId: other.id });
    const { user: notDone } = await createUser({ role: Role.EMPLOYEE, username: "yarim", companyId: other.id });
    await prisma.trainingCompletion.create({ data: { userId: emp.id, trainingId: training.id, completedAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.trainingCompletion.create({ data: { userId: bEmp.id, trainingId: training.id, completedAt: new Date("2026-12-02T10:00:00Z") } });
    await complete(notDone.id, videos[0]!.id);
    await prisma.certificate.create({
      data: {
        certificateNumber: "AKK-2026-000001", userId: emp.id, trainingId: training.id, companyId: company.id, issuedById: manager.id,
        employeeFullName: "Test Kullanıcı", companyName: company.name, trainingTitle: "Yangın", trainingDurationSeconds: 100,
        completedAt: new Date(), issuerFullName: "Test Kullanıcı",
      },
    });

    const res = await request(app).get(`/api/v1/admin/trainings/${training.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.training).toMatchObject({ title: "Yangın", videoCount: 2, durationSeconds: 100 });
    expect(res.body.videos.map((v: { title: string }) => v.title)).toEqual(["Giriş", "Söndürücüler"]);
    expect(res.body.videos[0].videoKey).toBeUndefined();
    expect(res.body.totalCompleted).toBe(2);
    expect(res.body.companies.map((c: { company: { name: string } }) => c.company.name)).toEqual(["Beta Ltd.", "Örnek İnşaat A.Ş."]);
    const [beta, ornek] = res.body.companies;
    expect(beta.employees).toEqual([expect.objectContaining({ username: "beta.calisan", certificate: null })]);
    expect(ornek.employees[0]).toMatchObject({ username: "ali", certificate: { certificateNumber: "AKK-2026-000001" } });

    await prisma.training.update({ where: { id: training.id }, data: { status: TrainingStatus.ARCHIVED } });
    expect((await request(app).get(`/api/v1/admin/trainings/${training.id}`).set(auth)).status).toBe(404);
  });

  it("eğitim başlığı ve video başlığı güncellenir; boş başlık ve boş istek reddedilir", async () => {
    await setup();
    const auth = await login("admin");
    const v = await createVideo({ title: "Eski Başlık" });

    const ok = await request(app).patch(`/api/v1/admin/trainings/${v.trainingId}`).set(auth).send({ title: "  Yeni Başlık  " });
    expect(ok.status).toBe(200);
    expect(ok.body.training.title).toBe("Yeni Başlık");

    const empty = await request(app).patch(`/api/v1/admin/trainings/${v.trainingId}`).set(auth).send({ title: " " });
    expect(empty.status).toBe(400);
    expect(empty.body.error.details[0].message).toBe("Başlık en az 2 karakter olmalı.");
    expect((await request(app).patch(`/api/v1/admin/trainings/${v.trainingId}`).set(auth).send({})).status).toBe(400);

    const video = await request(app).patch(`/api/v1/admin/videos/${v.id}`).set(auth).send({ title: "Söndürücü türleri" });
    expect(video.body.video).toMatchObject({ id: v.id, title: "Söndürücü türleri" });
    expect((await request(app).patch(`/api/v1/admin/videos/${v.id}`).set(auth).send({ title: "" })).status).toBe(400);
  });

  it("videoların sırası değiştirilir; eksik, fazla veya tekrarlı liste reddedilir", async () => {
    await setup();
    const auth = await login("admin");
    const { training, videos } = await createTraining({}, [{ title: "A" }, { title: "B" }, { title: "C" }]);
    const [a, b, c] = videos.map((v) => v.id);
    const other = await createVideo();
    const url = `/api/v1/admin/trainings/${training.id}/video-order`;

    const ok = await request(app).put(url).set(auth).send({ videoIds: [c, a, b] });
    expect(ok.status).toBe(200);
    expect(ok.body.videos.map((v: { title: string }) => v.title)).toEqual(["C", "A", "B"]);

    for (const videoIds of [[a, b], [a, b, c, other.id], [a, a, b]]) {
      const bad = await request(app).put(url).set(auth).send({ videoIds });
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe("INVALID_ORDER");
    }
  });

  it("kapak yüklenir ve değiştirilince eski dosya silinir; kaldırılabilir", async () => {
    await setup();
    const auth = await login("admin");
    const { trainingId: id } = await createVideo();

    const first = await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth).attach("cover", PNG, "kapak.png");
    expect(first.status).toBe(200);
    expect(first.body.training.coverUrl).toMatch(/^\/media\/covers\/.+\.png\?exp=/);
    const firstKey = (await prisma.training.findUniqueOrThrow({ where: { id } })).coverImageKey!;
    expect(existsSync(path.join(storageRoot, firstKey))).toBe(true);
    expect((await request(app).get(first.body.training.coverUrl)).status).toBe(200);

    await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth).attach("cover", PNG, "yeni.png");
    const secondKey = (await prisma.training.findUniqueOrThrow({ where: { id } })).coverImageKey!;
    expect(secondKey).not.toBe(firstKey);
    expect(existsSync(path.join(storageRoot, firstKey))).toBe(false);

    const removed = await request(app).delete(`/api/v1/admin/trainings/${id}/cover`).set(auth);
    expect(removed.body.training.coverUrl).toBeNull();
    expect(existsSync(path.join(storageRoot, secondKey))).toBe(false);
  });

  it("görsel olmayan dosya, çok büyük dosya ve dosyasız istek reddedilir", async () => {
    await setup();
    const auth = await login("admin");
    const { trainingId: id } = await createVideo();

    const fake = await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth).attach("cover", Buffer.from("merhaba"), "kapak.jpg");
    expect(fake.status).toBe(400);
    expect(fake.body.error.code).toBe("INVALID_IMAGE");

    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    const tooBig = await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth).attach("cover", big, "buyuk.png");
    expect(tooBig.status).toBe(413);

    expect((await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth)).status).toBe(400);
    expect((await prisma.training.findUniqueOrThrow({ where: { id } })).coverImageKey).toBeNull();

    expect((await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(await login("yetkili")).attach("cover", PNG, "k.png")).status).toBe(403);
  });
});

describe("Test ortamı (MEDIA_READ_ONLY)", () => {
  it("kapak değiştirilemez ve kaldırılamaz", async () => {
    await setup();
    const auth = await login("admin");
    const { trainingId: id } = await createVideo();
    env.MEDIA_READ_ONLY = true;
    try {
      const put = await request(app).put(`/api/v1/admin/trainings/${id}/cover`).set(auth).attach("cover", PNG, "k.png");
      expect(put.status).toBe(403);
      expect(put.body.error.code).toBe("MEDIA_READ_ONLY");
      expect((await request(app).delete(`/api/v1/admin/trainings/${id}/cover`).set(auth)).status).toBe(403);
    } finally {
      env.MEDIA_READ_ONLY = false;
    }
  });
});

describe("Admin: eğitimden video silme", () => {
  it("son video silinemez", async () => {
    await setup();
    const v = await createVideo();
    const res = await request(app).delete(`/api/v1/admin/videos/${v.id}`).set(await login("admin"));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("LAST_VIDEO");
  });

  it("silinen video artık şart değildir: kalanları bitirmiş çalışanın eğitimi en son bitirdiği videonun zamanıyla tamamlanır", async () => {
    const { emp } = await setup();
    const { user: other } = await createUser({ role: Role.EMPLOYEE, username: "veli", companyId: emp.companyId });
    const { training, videos } = await createTraining({}, [{}, {}, {}]);
    const [v1, v2, v3] = videos;
    await complete(emp.id, v1!.id, new Date("2026-12-01T10:00:00Z"));
    await complete(emp.id, v2!.id, new Date("2026-12-03T10:00:00Z"));
    await complete(other.id, v1!.id);

    expect((await request(app).delete(`/api/v1/admin/videos/${v3!.id}`).set(await login("admin"))).status).toBe(204);
    expect(await prisma.video.findUniqueOrThrow({ where: { id: v3!.id } })).toMatchObject({ archivedAt: expect.any(Date) });

    const completions = await prisma.trainingCompletion.findMany({ where: { trainingId: training.id } });
    expect(completions).toEqual([expect.objectContaining({ userId: emp.id, completedAt: new Date("2026-12-03T10:00:00Z") })]);

    // Çalışanın listesinde silinen video yok, eğitim tamamlanmış
    const detail = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(await login("ali"));
    expect(detail.body.videos).toHaveLength(2);
    expect(detail.body.training.progress).toMatchObject({ status: "COMPLETED", videoCount: 2, completedVideoCount: 2 });
  });
});

describe("Çalışan: eğitimler ve sıralı izleme", () => {
  it("yalnızca aktif ve videosu olan eğitimleri sırayla ve ilerlemesiyle görür", async () => {
    await setup();
    await createTraining({ title: "B", sortOrder: 2 }, [{ durationSeconds: 60 }, { durationSeconds: 40 }]);
    await createTraining({ title: "A", sortOrder: 1 });
    await createTraining({ title: "Pasif", status: TrainingStatus.PASSIVE });
    await createTraining({ title: "Silinmiş", status: TrainingStatus.ARCHIVED });
    await createTraining({ title: "Videosuz" }, []);

    const res = await request(app).get("/api/v1/my/trainings").set(await login("ali"));
    expect(res.headers["cache-control"]).toBe("no-store"); // telefon önbelleği eski listeyi göstermesin
    expect(res.body.items.map((t: { title: string }) => t.title)).toEqual(["A", "B"]);
    expect(res.body.items[1]).toMatchObject({
      durationSeconds: 100,
      progress: { status: "NOT_STARTED", percent: 0, videoCount: 2, completedVideoCount: 0, completedAt: null },
      certificate: null,
    });
  });

  it("ilk video açık, sonrakiler kilitli; kilitli video açılamaz ve izlenemez", async () => {
    await setup();
    const { training, videos } = await createTraining({}, [{ title: "1" }, { title: "2" }, { title: "3" }]);
    const auth = await login("ali");

    const detail = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(auth);
    expect(detail.body.videos.map((v: { title: string; locked: boolean }) => [v.title, v.locked])).toEqual([
      ["1", false], ["2", true], ["3", true],
    ]);
    expect(detail.body.training.progress.nextVideoId).toBe(videos[0]!.id);

    const locked = await request(app).get(`/api/v1/my/videos/${videos[1]!.id}`).set(auth);
    expect(locked.status).toBe(403);
    expect(locked.body.error.code).toBe("VIDEO_LOCKED");
    expect((await heartbeat(auth, videos[2]!.id, 0)).status).toBe(403);
  });

  it("detayda imzalı izleme bağlantısı ve eğitimdeki yeri döner", async () => {
    await setup();
    const { videos } = await createTraining({ title: "Yangın" }, [{}, {}]);
    const res = await request(app).get(`/api/v1/my/videos/${videos[0]!.id}`).set(await login("ali"));
    expect(res.body.video).toMatchObject({ index: 0, nextVideoId: videos[1]!.id, training: { title: "Yangın", videoCount: 2 } });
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
    expect(res.body.trainingCompletedAt).toBe(res.body.progress.completedAt);

    const list = await request(app).get("/api/v1/my/trainings").set(auth);
    expect(list.body.items[0].progress).toMatchObject({ status: "COMPLETED", percent: 100 });
  });

  it("çok videolu eğitim: videolar sırayla açılır, eğitim son video bitince tamamlanır", async () => {
    const { emp } = await setup();
    const { training, videos } = await createTraining({}, [{ durationSeconds: 30 }, { durationSeconds: 30 }]);
    const [v1, v2] = videos;
    const auth = await login("ali");

    let res = await watchAll(auth, emp.id, v1!.id, 30);
    expect(res.body.trainingCompletedAt).toBeNull();

    let detail = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(auth);
    expect(detail.body.videos.map((v: { locked: boolean }) => v.locked)).toEqual([false, false]);
    expect(detail.body.training.progress).toMatchObject({
      status: "IN_PROGRESS", percent: 50, completedVideoCount: 1, nextVideoId: v2!.id,
    });

    res = await watchAll(auth, emp.id, v2!.id, 30);
    expect(res.body.trainingCompletedAt).toBe(res.body.progress.completedAt);
    detail = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(auth);
    expect(detail.body.training.progress).toMatchObject({ status: "COMPLETED", percent: 100, nextVideoId: null });
  });

  it("tamamlanmış eğitime eklenen video eğitimi geri almaz ve kilitsizdir; tamamlamamış çalışan için şarttır", async () => {
    const { emp } = await setup();
    const { user: other } = await createUser({ role: Role.EMPLOYEE, username: "veli", companyId: emp.companyId });
    const { training, videos } = await createTraining({}, [{}]);
    await complete(emp.id, videos[0]!.id);
    await prisma.trainingCompletion.create({ data: { userId: emp.id, trainingId: training.id, completedAt: new Date() } });
    const added = await prisma.video.create({
      data: { trainingId: training.id, title: "Yeni", videoKey: "videos/test.mp4", durationSeconds: 100, position: 1 },
    });

    const done = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(await login("ali"));
    expect(done.body.training.progress).toMatchObject({ status: "COMPLETED", videoCount: 2, completedVideoCount: 1 });
    expect(done.body.videos[1]).toMatchObject({ id: added.id, locked: false });

    const notDone = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(await login("veli"));
    expect(notDone.body.videos.map((v: { locked: boolean }) => v.locked)).toEqual([false, true]);
    await complete(other.id, videos[0]!.id);
    const after = await request(app).get(`/api/v1/my/trainings/${training.id}`).set(await login("veli"));
    expect(after.body.training.progress).toMatchObject({ status: "IN_PROGRESS", percent: 50, nextVideoId: added.id });
  });

  it("eşzamanlı bildirimler tek kayıtta toplanır ve hata vermez", async () => {
    const { emp } = await setup();
    const v = await createVideo();
    const auth = await login("ali");
    const results = await Promise.all([0, 1, 2, 3, 4].map((p) => heartbeat(auth, v.id, p)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await prisma.videoProgress.count({ where: { userId: emp.id, videoId: v.id } })).toBe(1);
  });

  it("pasif eğitim görünmez ve izlenemez; tekrar aktif olunca ilerleme korunur", async () => {
    const { emp } = await setup();
    const v = await createVideo();
    const auth = await login("ali");
    await heartbeat(auth, v.id, 0);
    await passTime(emp.id, v.id, 15);
    await heartbeat(auth, v.id, 15);

    await prisma.training.update({ where: { id: v.trainingId }, data: { status: TrainingStatus.PASSIVE } });
    expect((await request(app).get("/api/v1/my/trainings").set(auth)).body.items).toHaveLength(0);
    expect((await request(app).get(`/api/v1/my/trainings/${v.trainingId}`).set(auth)).status).toBe(404);
    expect((await request(app).get(`/api/v1/my/videos/${v.id}`).set(auth)).status).toBe(404);
    expect((await heartbeat(auth, v.id, 20)).status).toBe(404);

    await prisma.training.update({ where: { id: v.trainingId }, data: { status: TrainingStatus.ACTIVE } });
    const detail = await request(app).get(`/api/v1/my/videos/${v.id}`).set(auth);
    expect(detail.body.video.progress).toMatchObject({ lastPositionSeconds: 15, maxVerifiedSeconds: 15 });
  });

  it("geçersiz konum reddedilir; çalışan dışındaki roller izleme uç noktalarını kullanamaz", async () => {
    await setup();
    const v = await createVideo();
    const auth = await login("ali");
    expect((await heartbeat(auth, v.id, -1)).status).toBe(400);
    expect((await heartbeat(auth, v.id, "abc")).status).toBe(400);
    expect((await request(app).get("/api/v1/my/trainings").set(await login("yetkili"))).status).toBe(403);
  });
});

describe("Firma yetkilisi: çalışan ilerlemesi", () => {
  it("aktif eğitimleri ve çalışanın tamamladığı silinmiş eğitimi video ayrıntısıyla gösterir", async () => {
    const { emp } = await setup();
    const { videos: active } = await createTraining({ title: "Aktif", sortOrder: 1 }, [{ durationSeconds: 50 }, { durationSeconds: 50 }]);
    const { training: archived, videos: archivedVideos } = await createTraining({ title: "Kaldırılan", status: TrainingStatus.ARCHIVED, sortOrder: 2 });
    await createTraining({ title: "Hiç izlenmemiş arşiv", status: TrainingStatus.ARCHIVED });
    await complete(emp.id, archivedVideos[0]!.id);
    await prisma.trainingCompletion.create({ data: { userId: emp.id, trainingId: archived.id, completedAt: new Date() } });
    await complete(emp.id, active[0]!.id);
    await prisma.videoProgress.create({ data: { userId: emp.id, videoId: active[1]!.id, maxVerifiedSeconds: 20 } });

    const res = await request(app).get(`/api/v1/company/employees/${emp.id}/progress`).set(await login("yetkili"));
    expect(res.status).toBe(200);
    expect(res.body.employee.username).toBe("ali");
    type T = { title: string; status: string; progress: { status: string; percent: number; completedVideoCount: number } };
    expect(res.body.trainings.map((t: T) => [t.title, t.status, t.progress.status, t.progress.percent, t.progress.completedVideoCount])).toEqual([
      ["Aktif", "ACTIVE", "IN_PROGRESS", 70, 1],
      ["Kaldırılan", "ARCHIVED", "COMPLETED", 100, 1],
    ]);
    expect(res.body.trainings[0].videos.map((v: { progress: { percent: number } }) => v.progress.percent)).toEqual([100, 40]);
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
