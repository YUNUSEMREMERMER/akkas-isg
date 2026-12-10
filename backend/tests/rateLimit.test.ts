import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { createLoginLimiters } from "../src/modules/auth/rateLimit.js";

/** Gerçek giriş yerine: şifre "dogru" ise başarılı, değilse 401. */
function makeApp() {
  const app = express();
  app.use(express.json());
  app.post(
    "/login",
    ...createLoginLimiters({ windowMs: 60_000, perAccount: 3, perIp: 5, enabled: true }),
    (req, res) => {
      if (req.body.password === "dogru") res.json({ ok: true });
      else res.status(401).json({ error: { code: "INVALID_CREDENTIALS" } });
    },
  );
  return app;
}

const attempt = (app: express.Express, username: string, password: string) =>
  request(app).post("/login").send({ username, password });

describe("Giriş denemesi sınırı", () => {
  it("başarılı girişler sayılmaz: aynı ağdan art arda giriş-çıkış yapılabilir", async () => {
    const app = makeApp();
    for (let i = 0; i < 20; i++) {
      expect((await attempt(app, i % 2 ? "ali" : "ayse", "dogru")).status).toBe(200);
    }
  });

  it("bir hesaba çok fazla hatalı deneme o hesabı geçici olarak kilitler, diğer hesapları etkilemez", async () => {
    const app = makeApp();
    for (let i = 0; i < 3; i++) expect((await attempt(app, "ali", "yanlis")).status).toBe(401);

    const blocked = await attempt(app, "ALI", "dogru"); // büyük/küçük harf aynı hesap
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");

    expect((await attempt(app, "ayse", "dogru")).status).toBe(200);
  });

  it("aynı ağdan toplamda çok fazla hatalı deneme olursa yeni denemeler de durdurulur", async () => {
    const app = makeApp();
    for (const u of ["a1", "a2", "a3", "a4", "a5"]) expect((await attempt(app, u, "yanlis")).status).toBe(401);
    expect((await attempt(app, "a6", "dogru")).status).toBe(429);
  });
});
