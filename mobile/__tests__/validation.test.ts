import { setLang } from "@/i18n";
import { collectErrors, passwordProblem, required } from "@/lib/validation";

beforeEach(() => setLang("tr"));

describe("form doğrulama", () => {
  it("şifre kuralı backend ile aynıdır", () => {
    expect(passwordProblem("kisa1")).toBe("Şifre en az 8 karakter olmalı.");
    expect(passwordProblem("12345678")).toBe("Şifre en az bir harf içermeli.");
    expect(passwordProblem("sadeceharf")).toBe("Şifre en az bir rakam içermeli.");
    expect(passwordProblem("Şifre2026")).toBeUndefined();
  });

  it("boş alanları ve hataları toplar", () => {
    expect(collectErrors({ a: required(" ", "Ad"), b: required("x", "Soyad") })).toEqual({ a: "Ad zorunlu." });
  });

  it("İngilizcede mesajlar İngilizce döner", async () => {
    await setLang("en");
    expect(passwordProblem("kisa1")).toBe("Password must be at least 8 characters.");
    expect(required("", "Username")).toBe("Username is required.");
  });
});
