# AKKAŞ İSG — Backend

Node.js + TypeScript + Express 5 + PostgreSQL + Prisma 7.

## Kurulum

Gereksinimler: Node.js 20+, PostgreSQL 16 (kök klasördeki `docker compose up -d` ile de açılabilir).

```bash
cp .env.example .env
npm install                 # Prisma istemcisini de üretir
npx prisma migrate deploy   # Tabloları oluşturur
npm run db:seed             # .env'deki bilgilerle ilk admin hesabını açar
npm run dev
```

## Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu (değişiklikte yeniden başlar) |
| `npm run build` / `npm start` | Derleme ve üretim çalıştırma |
| `npm test` | Testler (`akkas_isg_test` veritabanını kullanır, içini her testte temizler). İlk seferde tabloları açın: `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/akkas_isg_test npx prisma migrate deploy` |
| `npm run typecheck` | Tip kontrolü |
| `npm run prisma:migrate` | Şema değişikliğinden yeni migration üretir |
| `npm run db:seed` | İlk admin hesabını oluşturur (varsa dokunmaz) |
| `npm run create-admin` | Ek admin hesabı açar (aşağıda) |

### Admin hesabı açma

Admin hesapları uygulama içinden açılmaz. Şifre komut geçmişinde görünmesin diye ortam değişkeninden okunur:

```bash
ADMIN_PASSWORD='GucluSifre2026' npm run create-admin -- mehmet Mehmet Akkaş
```

## Ortam değişkenleri

| Değişken | Varsayılan | Açıklama |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL bağlantı adresi |
| `JWT_ACCESS_SECRET` | — | Erişim anahtarı imza değeri, en az 32 karakter |
| `JWT_ACCESS_TTL` | `15m` | Erişim anahtarı ömrü |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | Yenileme anahtarı ömrü (gün) |
| `PORT` | `3000` | Sunucu portu |
| `LOG_LEVEL` | `info` | Log seviyesi |
| `CORS_ORIGINS` | boş | Virgülle ayrılmış izinli origin'ler (mobil için gerekmez) |
| `LOGIN_RATE_LIMIT_MAX` | `10` | IP başına giriş denemesi sınırı |
| `LOGIN_RATE_LIMIT_WINDOW_MINUTES` | `15` | Bu sınırın süresi (dakika) |
| `SEED_ADMIN_*` | — | `db:seed` ile açılacak ilk admin bilgileri |
| `TEST_DATABASE_URL` | `…/akkas_isg_test` | Testlerin kullanacağı veritabanı |

## Klasör yapısı

```
src/
  config/env.ts          Ortam değişkenlerinin doğrulanması
  lib/                   prisma, logger, hata sınıfları, şifre, kullanıcı adı, token
  middlewares/           authenticate, authorize(rol), şifre değiştirme zorunluluğu, validate, hata yönetimi
  modules/auth/          routes.ts → service.ts (iş kuralları) → Prisma
  generated/prisma/      Prisma istemcisi (otomatik üretilir, git'e girmez)
  app.ts, server.ts
prisma/
  schema.prisma, migrations/, seed.ts
scripts/create-admin.ts
tests/
```

Kurallar: iş kuralları `service.ts` dosyalarındadır; route dosyaları yalnızca doğrulama ve yanıtla ilgilenir. Kod İngilizce, kullanıcıya dönen mesajlar Türkçedir.

## API

Tüm uç noktalar `/api/v1` altındadır. Hata biçimi her yerde aynıdır:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Kullanıcı adı veya şifre hatalı.", "details": [] } }
```

### Kimlik doğrulama

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `POST` | `/auth/login` | `{ username, password }` → `{ accessToken, refreshToken, user }` |
| `POST` | `/auth/refresh` | `{ refreshToken }` → yeni anahtar çifti (eski anahtar iptal olur) |
| `POST` | `/auth/logout` | `{ refreshToken }` → 204 |
| `GET` | `/auth/me` | Oturumdaki kullanıcı ve firması |
| `POST` | `/auth/change-password` | `{ currentPassword, newPassword }` → yeni anahtar çifti |
| `GET` | `/health` | Sunucu ve veritabanı durumu (`/api/v1` dışında) |

Korumalı isteklerde `Authorization: Bearer <accessToken>` gönderilir.

Kurallar:

- Kullanıcı adı tüm sistemde benzersiz ve büyük/küçük harf duyarsızdır. `İ`, `I` ve `ı` aynı kabul edilir, böylece Türkçe/İngilizce klavye farkı girişi engellemez.
- Şifre en az 8 karakter olur, harf ve rakam içerir.
- Hesap durumu yalnızca şifre doğruysa söylenir: onay bekleyen çalışana `ACCOUNT_PENDING`, pasif kullanıcıya `ACCOUNT_PASSIVE` döner.
- `mustChangePassword` açıksa yalnızca `/auth/me`, `/auth/change-password` ve `/auth/logout` çalışır; diğer korumalı işlemler `PASSWORD_CHANGE_REQUIRED` döner.
- Kullanıcının durumu her istekte veritabanından okunur; pasife alınan kullanıcı anında engellenir.
- Yenileme anahtarları veritabanında hash'li tutulur ve her kullanımda yenilenir. İptal edilmiş bir anahtar tekrar kullanılırsa kullanıcının tüm oturumları kapatılır.
- Şifre değişince diğer cihazlardaki oturumlar kapanır.
