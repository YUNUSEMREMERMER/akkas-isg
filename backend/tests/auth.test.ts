import { afterAll, beforeEach, describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { requireAuth } from "../src/middlewares/auth.js";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import { normalizeUsername } from "../src/lib/username.js";
import { generateTemporaryPassword, passwordSchema } from "../src/lib/password.js";
import { Role, UserStatus } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();
const login = (username: string, password: string) =>
  request(app).post("/api/v1/auth/login").send({ username, password });

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe("GET /health", () => {
  it("veritabanı bağlantısıyla birlikte ok döner", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "ok" });
  });
});

describe("POST /auth/login", () => {
  it("doğru bilgilerle anahtarları ve kullanıcıyı döner; kullanıcı adı büyük/küçük harf duyarsız", async () => {
    const company = await createCompany();
    const { password } = await createUser({ role: Role.COMPANY_MANAGER, username: "ayse.yilmaz", companyId: company.id });

    const res = await login("AYSE.YILMAZ", password);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      username: "ayse.yilmaz",
      role: "COMPANY_MANAGER",
      company: { code: "F001", name: "Örnek İnşaat A.Ş." },
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const stored = await prisma.user.findUniqueOrThrow({ where: { username: "ayse.yilmaz" } });
    expect(stored.lastLoginAt).not.toBeNull();
  });

  it("yanlış şifre ve olmayan kullanıcı için aynı hatayı verir", async () => {
    await createUser({ username: "admin" });
    const wrong = await login("admin", "Yanlis1234");
    const missing = await login("yok", "Yanlis1234");
    for (const res of [wrong, missing]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
      expect(res.body.error.message).toBe("Kullanıcı adı veya şifre hatalı.");
    }
  });

  it("onay bekleyen çalışana doğru şifrede ACCOUNT_PENDING, yanlış şifrede INVALID_CREDENTIALS döner", async () => {
    const company = await createCompany();
    const { password } = await createUser({
      role: Role.EMPLOYEE, username: "mehmet", status: UserStatus.PENDING, companyId: company.id,
    });
    const ok = await login("mehmet", password);
    expect(ok.status).toBe(403);
    expect(ok.body.error.code).toBe("ACCOUNT_PENDING");
    expect(ok.body.error.details).toEqual({ manager: null }); // firmanın aktif yetkilisi yok

    const wrong = await login("mehmet", "Yanlis1234");
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("pasif kullanıcı giriş yapamaz", async () => {
    const company = await createCompany();
    const { password } = await createUser({
      role: Role.EMPLOYEE, username: "eski", status: UserStatus.PASSIVE, companyId: company.id,
    });
    const res = await login("eski", password);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_PASSIVE");
  });

  it("eksik alanlarda Türkçe doğrulama hatası döner", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({ username: "" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: "username", message: "Kullanıcı adı zorunlu." })]),
    );
  });

  it("geçersiz JSON için anlaşılır hata verir", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("content-type", "application/json")
      .send("{bozuk");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });
});

describe("GET /auth/me ve kimlik doğrulama", () => {
  it("token olmadan 401, geçerli token ile kullanıcıyı döner", async () => {
    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);

    const { password } = await createUser();
    const { accessToken } = (await login("admin", password)).body;
    const res = await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: "admin", role: "ADMIN", company: null });
  });

  it("çalışan, firmasının aktif yetkilisinin adını görür; onay bekleyen çalışana yetkilinin adı söylenir", async () => {
    const company = await createCompany();
    await createUser({ role: Role.COMPANY_MANAGER, username: "eski", firstName: "Eski", lastName: "Yetkili", status: UserStatus.PASSIVE, companyId: company.id });
    await createUser({ role: Role.COMPANY_MANAGER, username: "yetkili", firstName: "Ayşe", lastName: "Kaya", companyId: company.id });
    const { password } = await createUser({ role: Role.EMPLOYEE, username: "ali", companyId: company.id });
    const { password: pendingPassword } = await createUser({
      role: Role.EMPLOYEE, username: "veli", status: UserStatus.PENDING, companyId: company.id,
    });

    const signedIn = await login("ali", password);
    expect(signedIn.body.user.company).toEqual({
      id: company.id, code: company.code, name: company.name, manager: { firstName: "Ayşe", lastName: "Kaya" },
    });
    const me = await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${signedIn.body.accessToken}`);
    expect(me.body.user.company.manager).toEqual({ firstName: "Ayşe", lastName: "Kaya" });

    const pending = await login("veli", pendingPassword);
    expect(pending.body.error.details).toEqual({ manager: { firstName: "Ayşe", lastName: "Kaya" } });
  });

  it("sahte veya bozuk token reddedilir", async () => {
    const res = await request(app).get("/api/v1/auth/me").set("authorization", "Bearer abc.def.ghi");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("TOKEN_INVALID");
  });

  it("pasife alınan kullanıcının elindeki erişim anahtarı hemen geçersiz olur", async () => {
    const { user, password } = await createUser();
    const { accessToken } = (await login("admin", password)).body;
    await prisma.user.update({ where: { id: user.id }, data: { status: UserStatus.PASSIVE } });

    const res = await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("ACCOUNT_INACTIVE");
  });
});

describe("Zorunlu şifre değiştirme", () => {
  // Korumalı bir route'u temsil eden küçük uygulama
  const guarded = express().get("/korumali", ...requireAuth, (_req, res) => {
    res.json({ ok: true });
  });
  guarded.use(errorHandler);

  it("şifre değişene kadar korumalı işlemler PASSWORD_CHANGE_REQUIRED döner, sonra açılır", async () => {
    const { password } = await createUser({ username: "yetkili", role: Role.COMPANY_MANAGER, mustChangePassword: true,
      companyId: (await createCompany()).id });
    const first = (await login("yetkili", password)).body;
    expect(first.user.mustChangePassword).toBe(true);

    const blocked = await request(guarded).get("/korumali").set("authorization", `Bearer ${first.accessToken}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    // /me zorunlu değişiklik sırasında da çalışır
    const me = await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${first.accessToken}`);
    expect(me.status).toBe(200);

    const changed = await request(app)
      .post("/api/v1/auth/change-password")
      .set("authorization", `Bearer ${first.accessToken}`)
      .send({ currentPassword: password, newPassword: "YeniSifre2026" });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);

    const allowed = await request(guarded).get("/korumali").set("authorization", `Bearer ${changed.body.accessToken}`);
    expect(allowed.status).toBe(200);

    // Eski yenileme anahtarı artık geçersiz, yeni şifreyle giriş yapılabilir
    const oldRefresh = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: first.refreshToken });
    expect(oldRefresh.status).toBe(401);
    expect((await login("yetkili", "YeniSifre2026")).status).toBe(200);
    expect((await login("yetkili", password)).status).toBe(401);
  });
});

describe("POST /auth/change-password", () => {
  it("mevcut şifre yanlışsa veya yeni şifre kurala uymuyorsa reddeder", async () => {
    const { password } = await createUser();
    const { accessToken } = (await login("admin", password)).body;
    const auth = { authorization: `Bearer ${accessToken}` };

    const wrongCurrent = await request(app).post("/api/v1/auth/change-password").set(auth)
      .send({ currentPassword: "Yanlis1234", newPassword: "YeniSifre2026" });
    expect(wrongCurrent.status).toBe(400);
    expect(wrongCurrent.body.error.message).toBe("Mevcut şifre hatalı.");

    const weak = await request(app).post("/api/v1/auth/change-password").set(auth)
      .send({ currentPassword: password, newPassword: "sadeceharf" });
    expect(weak.status).toBe(400);
    expect(weak.body.error.details[0]).toMatchObject({ field: "newPassword", message: "Şifre en az bir rakam içermeli." });

    const same = await request(app).post("/api/v1/auth/change-password").set(auth)
      .send({ currentPassword: password, newPassword: password });
    expect(same.status).toBe(400);
    expect(same.body.error.details[0].message).toBe("Yeni şifre mevcut şifreden farklı olmalı.");
  });
});

describe("Yenileme anahtarı", () => {
  it("anahtar döndürülür; eski anahtar tekrar kullanılırsa tüm oturumlar kapanır", async () => {
    const { password } = await createUser();
    const first = (await login("admin", password)).body;

    const second = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: first.refreshToken });
    expect(second.status).toBe(200);
    expect(second.body.refreshToken).not.toBe(first.refreshToken);

    const reuse = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: first.refreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe("REFRESH_INVALID");

    // Çalınma ihtimaline karşı yeni verilen anahtar da iptal edildi
    const afterReuse = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: second.body.refreshToken });
    expect(afterReuse.status).toBe(401);
  });

  it("çıkış yapılınca anahtar geçersiz olur", async () => {
    const { password } = await createUser();
    const { refreshToken } = (await login("admin", password)).body;

    expect((await request(app).post("/api/v1/auth/logout").send({ refreshToken })).status).toBe(204);
    expect((await request(app).post("/api/v1/auth/refresh").send({ refreshToken })).status).toBe(401);
  });

  it("süresi dolmuş anahtar ve pasif kullanıcı için yenileme yapılmaz", async () => {
    const { user, password } = await createUser();
    const a = (await login("admin", password)).body;
    await prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).post("/api/v1/auth/refresh").send({ refreshToken: a.refreshToken })).status).toBe(401);

    const b = (await login("admin", password)).body;
    await prisma.user.update({ where: { id: user.id }, data: { status: UserStatus.PASSIVE } });
    const res = await request(app).post("/api/v1/auth/refresh").send({ refreshToken: b.refreshToken });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("ACCOUNT_INACTIVE");
  });
});

describe("Yardımcılar", () => {
  it("kullanıcı adı normalizasyonu klavye farkını yok sayar", () => {
    expect(normalizeUsername("  ADMIN ")).toBe("admin");
    expect(normalizeUsername("admın")).toBe("admin");
    expect(normalizeUsername("İsmail.Şahin")).toBe("ismail.şahin");
  });

  it("geçici şifre her zaman şifre kuralını sağlar", () => {
    for (let i = 0; i < 200; i++) {
      expect(passwordSchema.safeParse(generateTemporaryPassword()).success).toBe(true);
    }
  });
});
