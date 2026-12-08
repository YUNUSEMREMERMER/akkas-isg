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
  modules/auth/          giriş, oturum, şifre değiştirme, çalışan kaydı
  modules/admin/         admin: firma yetkilisi yönetimi
  modules/company/       firma yetkilisi: çalışan yönetimi
  modules/users/         kullanıcı işlemlerinde ortak yardımcılar
                         (her modül: routes.ts → service.ts (iş kuralları) → Prisma)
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

### Çalışan kaydı

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `POST` | `/auth/register` | `{ companyCode, username, firstName, lastName, password }` → 201, hesap `PENDING` |

- Firma kodu, sistemde **aktif yetkilisi olan** bir firmaya ait olmalıdır; değilse `400` ve `companyCode` alan hatası döner.
- Firma kodları boşlukları alınıp büyük harfe çevrilerek saklanır (`f-001` ile `F-001` aynıdır).
- Kayıt onaylanana kadar giriş `ACCOUNT_PENDING` döner.

### Admin: firma yetkilileri (`ADMIN`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/admin/managers` | Liste. `?search=` (ad, soyad, kullanıcı adı, firma kodu/unvanı), `?status=ACTIVE\|PASSIVE`, `?page=&pageSize=` |
| `POST` | `/admin/managers` | `{ companyCode, username, firstName, lastName, password? }` → 201 `{ manager, temporaryPassword? }` |
| `GET` | `/admin/managers/:id` | Detay |
| `POST` | `/admin/managers/:id/reset-password` | `{ password? }` → `{ temporaryPassword? }` |
| `PATCH` | `/admin/managers/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }` |

- Firma kodu sistemde yoksa firma kaydı da açılır.
- Her firmada en fazla **bir aktif yetkili** olur (`COMPANY_HAS_MANAGER`). Yetkili değişince eski hesap pasife alınır, sonra yenisi oluşturulur. Kural eşzamanlı isteklerde de veritabanı kilidiyle korunur.
- Şifre boş bırakılırsa sistem 10 karakterlik geçici şifre üretir ve **yalnızca o yanıtta bir kez** döner. Admin şifreyi kendisi girdiyse yanıtta şifre dönmez.
- Yeni yetkili ve şifresi sıfırlanan kullanıcı ilk girişte şifresini değiştirmek zorundadır. Sıfırlama ve pasife alma tüm oturumları kapatır.

### Firma yetkilisi: çalışanlar (`COMPANY_MANAGER`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/company/employees` | Liste. `?status=PENDING\|ACTIVE\|PASSIVE`, `?search=`, `?page=&pageSize=` |
| `GET` | `/company/employees/summary` | `{ active, pending, passive }` sayıları |
| `GET` | `/company/employees/:id` | Detay |
| `POST` | `/company/employees/:id/approve` | Onay bekleyen kaydı onayla |
| `POST` | `/company/employees/:id/reject` | Onay bekleyen kaydı reddet → 204; kayıt silinir, kullanıcı adı serbest kalır |
| `PATCH` | `/company/employees/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }`; pasif çalışanın ilerleme ve sertifikaları korunur |
| `POST` | `/company/employees/:id/reset-password` | `{ password? }` → `{ temporaryPassword? }` |

- **Firma izolasyonu:** firma bilgisi her zaman oturumdaki yetkiliden alınır. Başka firmanın çalışanı `404` olarak görünür.
- Onay bekleyen kayıt pasife alınamaz ve şifresi sıfırlanamaz (`EMPLOYEE_PENDING`); onaylanır veya reddedilir.
