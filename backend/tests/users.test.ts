import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { Role, UserStatus } from "../src/generated/prisma/enums.js";
import { createCompany, createUser, resetDatabase } from "./helpers.js";

const app = createApp();

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

async function tokenFor(username: string, password: string): Promise<string> {
  const res = await request(app).post("/api/v1/auth/login").send({ username, password });
  expect(res.status).toBe(200);
  return res.body.accessToken;
}

async function adminToken() {
  const { password } = await createUser({ role: Role.ADMIN, username: "admin" });
  return tokenFor("admin", password);
}

/** Aktif yetkilisi olan bir firma ve yetkilinin token'ı */
async function companyWithManager(code = "F001", username = "yetkili") {
  const company = await createCompany(code, `${code} Ltd.`);
  const { user, password } = await createUser({ role: Role.COMPANY_MANAGER, username, companyId: company.id });
  return { company, manager: user, token: await tokenFor(username, password) };
}

async function employee(companyId: string, username: string, status: UserStatus = UserStatus.ACTIVE) {
  return (await createUser({ role: Role.EMPLOYEE, username, companyId, status })).user;
}

const register = (body: Record<string, string>) =>
  request(app)
    .post("/api/v1/auth/register")
    .send({ firstName: "Ali", lastName: "Veli", password: "Sifre1234", ...body });

describe("Admin: firma yetkilisi yönetimi", () => {
  it("yalnızca admin erişebilir", async () => {
    expect((await request(app).get("/api/v1/admin/managers")).status).toBe(401);
    const { token } = await companyWithManager();
    const res = await request(app).get("/api/v1/admin/managers").set("authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("şifre girilmezse geçici şifre üretir; firma kodunu normalize eder; ilk girişte şifre değişimi zorunlu", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const res = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: " f-001 ", companyName: "  Kaya   Yapı A.Ş. ", username: "Ayse.Kaya", firstName: "Ayşe", lastName: "Kaya" });

    expect(res.status).toBe(201);
    expect(res.body.temporaryPassword).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(res.body.manager).toMatchObject({
      username: "ayse.kaya", status: "ACTIVE", mustChangePassword: true,
      company: { code: "F-001", name: "Kaya Yapı A.Ş." },
    });

    const login = await request(app).post("/api/v1/auth/login")
      .send({ username: "ayse.kaya", password: res.body.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.user.mustChangePassword).toBe(true);
    const blocked = await request(app).get("/api/v1/company/employees")
      .set("authorization", `Bearer ${login.body.accessToken}`);
    expect(blocked.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("firma unvanı zorunludur", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const res = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: "F010", username: "unvansiz", firstName: "Ad", lastName: "Soyad" });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: "companyName" })]);
    expect(await prisma.company.count({ where: { code: "F010" } })).toBe(0);
  });

  it("admin şifreyi kendisi girerse yanıtta şifre dönmez", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const res = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: "F002", companyName: "Demir Ltd.", username: "mehmet", firstName: "Mehmet", lastName: "Demir", password: "Baslangic1" });
    expect(res.status).toBe(201);
    expect(res.body.temporaryPassword).toBeUndefined();
    expect((await request(app).post("/api/v1/auth/login").send({ username: "mehmet", password: "Baslangic1" })).status).toBe(200);
  });

  it("firmada tek aktif yetkili olur; kullanıcı adı büyük/küçük harf duyarsız benzersizdir", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    await companyWithManager("F001", "yetkili");

    const second = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: "f001", companyName: "F001 Ltd.", username: "ikinci", firstName: "İkinci", lastName: "Yetkili" });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("COMPANY_HAS_MANAGER");

    const dup = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: "F009", companyName: "Başka Firma", username: "YETKİLİ", firstName: "Aynı", lastName: "Ad" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("USERNAME_TAKEN");
  });

  it("aynı firmaya eşzamanlı iki yetkili isteğinden yalnızca biri başarılı olur", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const make = (username: string) =>
      request(app).post("/api/v1/admin/managers").set(auth)
        .send({ companyCode: "F777", companyName: "Eşzamanlı A.Ş.", username, firstName: "Ad", lastName: "Soyad" });
    const results = await Promise.all([make("birinci"), make("ikinci"), make("ucuncu")]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await prisma.user.count({ where: { role: Role.COMPANY_MANAGER, status: UserStatus.ACTIVE } })).toBe(1);
  });

  it("yetkili değişimi: eski yetkili pasife alınır, oturumu kapanır, yeni yetkili açılır; eski tekrar aktif edilemez", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const { manager, token: oldToken } = await companyWithManager("F001", "eski.yetkili");

    const passive = await request(app).patch(`/api/v1/admin/managers/${manager.id}/status`).set(auth)
      .send({ status: "PASSIVE" });
    expect(passive.status).toBe(200);
    expect(passive.body.manager.status).toBe("PASSIVE");
    expect(passive.body.manager.passivatedAt).not.toBeNull();

    expect((await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${oldToken}`)).status).toBe(401);
    expect(await prisma.refreshToken.count({ where: { userId: manager.id, revokedAt: null } })).toBe(0);

    const created = await request(app).post("/api/v1/admin/managers").set(auth)
      .send({ companyCode: "F001", companyName: "F001 Yeni Unvan Ltd.", username: "yeni.yetkili", firstName: "Yeni", lastName: "Yetkili" });
    expect(created.status).toBe(201);
    // Aynı firma kaydı kullanılır, unvan girilen yeni unvanla güncellenir
    expect(created.body.manager.company).toMatchObject({ id: manager.companyId, name: "F001 Yeni Unvan Ltd." });

    const reactivate = await request(app).patch(`/api/v1/admin/managers/${manager.id}/status`).set(auth)
      .send({ status: "ACTIVE" });
    expect(reactivate.status).toBe(409);
    expect(reactivate.body.error.code).toBe("COMPANY_HAS_MANAGER");
  });

  it("şifre sıfırlama: geçici şifre döner, eski şifre geçersiz olur, ilk girişte değişim zorunlu", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    const { manager } = await companyWithManager();

    const res = await request(app).post(`/api/v1/admin/managers/${manager.id}/reset-password`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.temporaryPassword).toEqual(expect.any(String));

    expect((await request(app).post("/api/v1/auth/login").send({ username: "yetkili", password: "Sifre1234" })).status).toBe(401);
    const login = await request(app).post("/api/v1/auth/login")
      .send({ username: "yetkili", password: res.body.temporaryPassword });
    expect(login.body.user.mustChangePassword).toBe(true);
  });

  it("listeleme firma koduyla arar ve sayfalar; olmayan kayıt 404, geçersiz numara 400", async () => {
    const auth = { authorization: `Bearer ${await adminToken()}` };
    await companyWithManager("ALFA1", "alfa");
    await companyWithManager("BETA2", "beta");

    const all = await request(app).get("/api/v1/admin/managers?pageSize=1").set(auth);
    expect(all.body).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(all.body.items).toHaveLength(1);

    const search = await request(app).get("/api/v1/admin/managers?search=beta2").set(auth);
    expect(search.body.items.map((m: { username: string }) => m.username)).toEqual(["beta"]);
    expect(search.body.items[0].passwordHash).toBeUndefined();

    const missing = await request(app).get("/api/v1/admin/managers/00000000-0000-4000-8000-000000000000").set(auth);
    expect(missing.status).toBe(404);
    expect((await request(app).get("/api/v1/admin/managers/abc").set(auth)).status).toBe(400);
  });
});

describe("Çalışan kaydı", () => {
  it("firma kodu yoksa veya firmanın aktif yetkilisi yoksa kayıt reddedilir", async () => {
    const unknown = await register({ companyCode: "YOK", username: "ali" });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details[0]).toMatchObject({ field: "companyCode" });

    const company = await createCompany("F005");
    await createUser({ role: Role.COMPANY_MANAGER, username: "pasif.yetkili", companyId: company.id, status: UserStatus.PASSIVE });
    expect((await register({ companyCode: "F005", username: "ali" })).status).toBe(400);
  });

  it("kayıt onay bekliyor durumunda açılır; firma kodu küçük harfle de girilebilir", async () => {
    await companyWithManager("ABC1");
    const res = await register({ companyCode: "abc1", username: "Ali.Veli" });
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ username: "ali.veli", firstName: "Ali", lastName: "Veli", status: "PENDING" });
    expect(res.body.message).toContain("onayladıktan sonra");
    expect(res.body.manager).toEqual({ firstName: "Test", lastName: "Kullanıcı" }); // onay bekleme ekranında gösterilir

    const login = await request(app).post("/api/v1/auth/login").send({ username: "ali.veli", password: "Sifre1234" });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe("ACCOUNT_PENDING");
  });

  it("kullanılan kullanıcı adı ve kurala uymayan bilgiler reddedilir", async () => {
    await companyWithManager("F001", "yetkili");
    const taken = await register({ companyCode: "F001", username: "YETKILI" });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe("USERNAME_TAKEN");

    const bad = await register({ companyCode: "F001", username: "a b", firstName: "123", password: "kisa" });
    expect(bad.status).toBe(400);
    const fields = bad.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["username", "firstName", "password"]));
  });
});

describe("Firma yetkilisi: çalışan yönetimi", () => {
  it("onay akışı: onaylanan çalışan giriş yapar, tekrar onay 409 döner", async () => {
    const { company, manager, token } = await companyWithManager();
    const auth = { authorization: `Bearer ${token}` };
    const pending = await employee(company.id, "ali", UserStatus.PENDING);

    const list = await request(app).get("/api/v1/company/employees?status=PENDING").set(auth);
    expect(list.body.items.map((e: { username: string }) => e.username)).toEqual(["ali"]);

    const approved = await request(app).post(`/api/v1/company/employees/${pending.id}/approve`).set(auth);
    expect(approved.status).toBe(200);
    expect(approved.body.employee).toMatchObject({ status: "ACTIVE", approvedAt: expect.any(String) });
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: pending.id } });
    expect(stored.approvedById).toBe(manager.id);

    expect((await request(app).post("/api/v1/auth/login").send({ username: "ali", password: "Sifre1234" })).status).toBe(200);
    const again = await request(app).post(`/api/v1/company/employees/${pending.id}/approve`).set(auth);
    expect(again.status).toBe(409);
  });

  it("reddedilen kayıt silinir ve aynı kullanıcı adıyla yeniden kayıt olunabilir", async () => {
    const { token } = await companyWithManager("F001");
    const auth = { authorization: `Bearer ${token}` };
    await register({ companyCode: "F001", username: "ali" });
    const pending = await prisma.user.findUniqueOrThrow({ where: { username: "ali" } });

    expect((await request(app).post(`/api/v1/company/employees/${pending.id}/reject`).set(auth)).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { username: "ali" } })).toBeNull();
    expect((await register({ companyCode: "F001", username: "ali" })).status).toBe(201);
  });

  it("pasife alınan çalışan giriş yapamaz, oturumu kapanır; yeniden aktifleştirilebilir", async () => {
    const { company, token } = await companyWithManager();
    const auth = { authorization: `Bearer ${token}` };
    const emp = await employee(company.id, "ali");
    const empToken = await tokenFor("ali", "Sifre1234");

    const res = await request(app).patch(`/api/v1/company/employees/${emp.id}/status`).set(auth).send({ status: "PASSIVE" });
    expect(res.body.employee.status).toBe("PASSIVE");
    expect((await request(app).get("/api/v1/auth/me").set("authorization", `Bearer ${empToken}`)).status).toBe(401);
    const login = await request(app).post("/api/v1/auth/login").send({ username: "ali", password: "Sifre1234" });
    expect(login.body.error.code).toBe("ACCOUNT_PASSIVE");

    const back = await request(app).patch(`/api/v1/company/employees/${emp.id}/status`).set(auth).send({ status: "ACTIVE" });
    expect(back.body.employee).toMatchObject({ status: "ACTIVE", passivatedAt: null });
  });

  it("onay bekleyen kayıt pasife alınamaz ve şifresi sıfırlanamaz", async () => {
    const { company, token } = await companyWithManager();
    const auth = { authorization: `Bearer ${token}` };
    const pending = await employee(company.id, "ali", UserStatus.PENDING);

    const status = await request(app).patch(`/api/v1/company/employees/${pending.id}/status`).set(auth).send({ status: "PASSIVE" });
    expect(status.body.error.code).toBe("EMPLOYEE_PENDING");
    const reset = await request(app).post(`/api/v1/company/employees/${pending.id}/reset-password`).set(auth);
    expect(reset.body.error.code).toBe("EMPLOYEE_PENDING");
  });

  it("çalışan şifresini sıfırlar; çalışan ilk girişte yeni şifre belirler", async () => {
    const { company, token } = await companyWithManager();
    const emp = await employee(company.id, "ali");
    const res = await request(app).post(`/api/v1/company/employees/${emp.id}/reset-password`)
      .set("authorization", `Bearer ${token}`).send({});
    const login = await request(app).post("/api/v1/auth/login").send({ username: "ali", password: res.body.temporaryPassword });
    expect(login.body.user.mustChangePassword).toBe(true);
  });

  it("firma izolasyonu: başka firmanın çalışanı görünmez ve üzerinde işlem yapılamaz", async () => {
    const a = await companyWithManager("A001", "yetkili.a");
    const b = await companyWithManager("B001", "yetkili.b");
    const empB = await employee(b.company.id, "calisan.b", UserStatus.PENDING);
    const authA = { authorization: `Bearer ${a.token}` };

    const list = await request(app).get("/api/v1/company/employees").set(authA);
    expect(list.body.total).toBe(0);

    for (const call of [
      request(app).get(`/api/v1/company/employees/${empB.id}`).set(authA),
      request(app).post(`/api/v1/company/employees/${empB.id}/approve`).set(authA),
      request(app).post(`/api/v1/company/employees/${empB.id}/reject`).set(authA),
      request(app).patch(`/api/v1/company/employees/${empB.id}/status`).set(authA).send({ status: "PASSIVE" }),
      request(app).post(`/api/v1/company/employees/${empB.id}/reset-password`).set(authA),
    ]) {
      expect((await call).status).toBe(404);
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: empB.id } })).status).toBe("PENDING");

    // Yetkili hesabı da çalışan uç noktalarından yönetilemez
    expect((await request(app).get(`/api/v1/company/employees/${b.manager.id}`).set({ authorization: `Bearer ${b.token}` })).status).toBe(404);
  });

  it("çalışan sayaçları ve rol kontrolü", async () => {
    const { company, token } = await companyWithManager();
    await employee(company.id, "a1");
    await employee(company.id, "a2");
    await employee(company.id, "p1", UserStatus.PENDING);
    await employee(company.id, "x1", UserStatus.PASSIVE);

    const summary = await request(app).get("/api/v1/company/employees/summary").set("authorization", `Bearer ${token}`);
    expect(summary.body).toEqual({ active: 2, pending: 1, passive: 1, pendingCertificates: 0 });

    const empToken = await tokenFor("a1", "Sifre1234");
    expect((await request(app).get("/api/v1/company/employees").set("authorization", `Bearer ${empToken}`)).status).toBe(403);
  });

  it("ad ve kullanıcı adında arama yapar", async () => {
    const { company, token } = await companyWithManager();
    await employee(company.id, "zeynep.ak");
    await employee(company.id, "can.oz");
    const res = await request(app).get("/api/v1/company/employees?search=zeyn").set("authorization", `Bearer ${token}`);
    expect(res.body.items.map((e: { username: string }) => e.username)).toEqual(["zeynep.ak"]);
  });
});
