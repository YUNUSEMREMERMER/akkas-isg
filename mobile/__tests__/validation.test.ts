import { collectErrors, passwordProblem, required } from "@/lib/validation";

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
});
