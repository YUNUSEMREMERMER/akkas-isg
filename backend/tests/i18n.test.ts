import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { EN_MESSAGES, requestLang, translate } from "../src/lib/i18n.js";

const app = createApp();

const SRC = path.resolve(import.meta.dirname, "../src");
/** Kullanıcıya gösterilmeyen metinler: ortam değişkeni kontrolleri, sertifika (hep Türkçe), loglar. */
const SKIP_FILES = new Set(["config/env.ts", "lib/certificatePdf.ts", "lib/tokens.ts", "lib/i18n.ts"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name === "generated") return [];
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith(".ts") ? [full] : [];
  });
}

/** Kaynak koddaki cümle biçimli Türkçe metinler (nokta ile biten, boşluk içeren dizgiler). */
function userMessages(): { file: string; message: string }[] {
  const found: { file: string; message: string }[] = [];
  for (const file of sourceFiles(SRC)) {
    const rel = path.relative(SRC, file).split(path.sep).join("/");
    if (SKIP_FILES.has(rel)) continue;
    const code = readFileSync(file, "utf8")
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && !/logger\.\w+\(/.test(line))
      .join("\n");
    // Büyük harfle başlayıp nokta ile biten, boşluk içeren dizgiler (SQL parçaları bu kalıba uymaz)
    const sentence = /(["'`])([A-ZÇĞİÖŞÜ](?:(?!\1)[^\n\\$]|\\.)*\s(?:(?!\1)[^\n\\$]|\\.)*\.)\1/g;
    for (const m of code.matchAll(sentence)) {
      found.push({ file: rel, message: m[2]!.replace(/\\(["'])/g, "$1") });
    }
    // ${label} ile üretilen ad/soyad mesajları
    for (const m of code.matchAll(/`\$\{label\}([^`]*)`/g)) {
      for (const label of ["Ad", "Soyad"]) found.push({ file: rel, message: `${label}${m[1]}` });
    }
  }
  return found;
}

describe("dil desteği", () => {
  it("Accept-Language başlığından dili seçer", () => {
    const lang = (h?: string) => requestLang({ headers: h === undefined ? {} : { "accept-language": h } });
    expect(lang()).toBe("tr");
    expect(lang("en")).toBe("en");
    expect(lang("en-US,en;q=0.9")).toBe("en");
    expect(lang("de-DE,en;q=0.5,tr;q=0.8")).toBe("tr");
    expect(lang("fr")).toBe("tr");
    expect(lang("tr-TR")).toBe("tr");
  });

  it("kullanıcıya gösterilen her mesajın İngilizcesi var", () => {
    const messages = userMessages();
    expect(messages.length).toBeGreaterThan(50);
    const missing = messages.filter((m) => !(m.message in EN_MESSAGES)).map((m) => `${m.file}: ${m.message}`);
    expect(missing).toEqual([]);
  });

  it("çevirisi olmayan mesajı olduğu gibi bırakır", () => {
    expect(translate("Kayıt bulunamadı.", "en")).toBe("Record not found.");
    expect(translate("Kayıt bulunamadı.", "tr")).toBe("Kayıt bulunamadı.");
    expect(translate("Bilinmeyen.", "en")).toBe("Bilinmeyen.");
  });

  it("API hata mesajlarını ve alan hatalarını istenen dilde döner", async () => {
    const tr = await request(app).post("/api/v1/auth/login").send({ username: "", password: "" });
    expect(tr.status).toBe(400);
    expect(tr.body.error.message).toBe("Gönderilen bilgiler geçersiz.");

    const en = await request(app).post("/api/v1/auth/login").set("Accept-Language", "en").send({ username: "", password: "" });
    expect(en.body.error.message).toBe("The submitted information is invalid.");
    expect(en.body.error.details).toContainEqual({ field: "username", message: "Username is required." });

    const notFound = await request(app).get("/api/v1/yok").set("Accept-Language", "en");
    expect(notFound.body.error).toEqual({ code: "ROUTE_NOT_FOUND", message: "The requested address was not found." });

    const wrong = await request(app)
      .post("/api/v1/auth/login")
      .set("Accept-Language", "en")
      .send({ username: "olmayan.kullanici", password: "Yanlis12345" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe("Incorrect username or password.");
  });
});
