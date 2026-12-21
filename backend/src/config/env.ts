import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL tanımlı olmalı"),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET en az 32 karakter olmalı"),
  JWT_ACCESS_TTL: z.string().regex(/^\d+[smhd]$/, "JWT_ACCESS_TTL ör. 15m, 1h biçiminde olmalı").default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [])),
  // Giriş denemesi sınırları (yalnızca başarısız denemeler sayılır)
  // Aynı IP'den aynı kullanıcı adına:
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  // Aynı IP'den tüm kullanıcı adlarına toplam (ör. bir fabrikanın ortak internet bağlantısı):
  LOGIN_IP_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  // Aynı IP'den çalışan kaydı sayısı:
  REGISTER_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),

  // Medya dosyaları (videolar, kapak görselleri, sertifika PDF'leri) sunucudaki bu klasörde tutulur
  STORAGE_DIR: z.string().min(1).default("./storage"),
  // Test ortamı canlının video ve kapak klasörünü salt okunur kullanır: kapak değiştirme ve video ekleme kapalıdır
  MEDIA_READ_ONLY: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  // Medya bağlantılarının imzası için gizli değer (en az 32 karakter)
  MEDIA_SIGNING_SECRET: z.string().min(32, "MEDIA_SIGNING_SECRET en az 32 karakter olmalı"),
  // İmzalı medya bağlantısının geçerlilik süresi (dakika)
  MEDIA_URL_TTL_MINUTES: z.coerce.number().int().positive().default(240),
  // Medya bağlantılarının başına eklenecek adres (ör. https://api.akkasisg.com). Boşsa göreli yol döner.
  PUBLIC_BASE_URL: z
    .string()
    .optional()
    .transform((v) => (v ?? "").replace(/\/+$/, "")),

  // Sertifika numarası öneki: AKK-2026-000001
  CERTIFICATE_NUMBER_PREFIX: z.string().regex(/^[A-Z0-9]{1,10}$/).default("AKK"),
  // Sertifikanın sol üstüne basılacak logo (PNG veya JPG). Boşsa assets/logo/akkas-isg-logo.png kullanılır.
  CERTIFICATE_LOGO_PATH: z.string().optional(),

  // İzleme doğrulaması: bir videonun tamamlanmış sayılması için izlenmesi gereken oran
  VIDEO_COMPLETION_THRESHOLD: z.coerce.number().gt(0).max(1).default(0.95),
  // İki ilerleme bildirimi arasında en fazla bu kadar saniye "izlenmiş" sayılır (uzun duraklatmalar sayılmaz)
  PROGRESS_MAX_GAP_SECONDS: z.coerce.number().int().positive().default(60),
  // Ağ gecikmesi payı: geçen sürenin bu oranı kadar fazlası kabul edilir (0.1 = %10)
  PROGRESS_CATCH_UP_RATIO: z.coerce.number().min(0).max(0.5).default(0.1),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Ortam değişkenleri geçersiz:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();
