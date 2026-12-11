import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";
import { getLang, setLang, t } from "@/i18n";

/** Sözlükteki tüm anahtar yolları ("auth.signIn" gibi). */
function paths(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "string" || ("one" in v && "other" in v) ? [`${prefix}${k}`] : paths(v, `${prefix}${k}.`),
  );
}

describe("dil desteği", () => {
  afterEach(() => setLang("tr"));

  it("Türkçe ve İngilizce sözlüklerde aynı anahtarlar var", () => {
    expect(paths(en).sort()).toEqual(paths(tr).sort());
  });

  it("yer tutucuları doldurur ve dili değiştirir", async () => {
    await setLang("tr");
    expect(t("manager.hello", { name: "Ali" })).toBe("Merhaba Ali");
    await setLang("en");
    expect(getLang()).toBe("en");
    expect(t("manager.hello", { name: "Ali" })).toBe("Hello Ali");
  });

  it("İngilizcede tekil/çoğul ayrımı yapar", async () => {
    await setLang("en");
    expect(t("admin.people", { count: 1 })).toBe("1 person");
    expect(t("admin.people", { count: 3 })).toBe("3 people");
    expect(t("manager.certificatesCreated", { count: 1 })).toBe("Certificate created.");
    expect(t("manager.certificatesCreated", { count: 4 })).toBe("4 certificates created.");
    await setLang("tr");
    expect(t("admin.people", { count: 3 })).toBe("3 kişi");
    expect(t("manager.certificatesCreated", { count: 1 })).toBe("Sertifika oluşturuldu.");
  });
});
