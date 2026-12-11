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
| `npm run add-video` | Elle eğitim videosu ekler (aşağıda) |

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
| `LOGIN_RATE_LIMIT_MAX` | `10` | Aynı IP'den aynı kullanıcı adına başarısız giriş sınırı |
| `LOGIN_IP_RATE_LIMIT_MAX` | `100` | Aynı IP'den toplam başarısız giriş sınırı |
| `REGISTER_RATE_LIMIT_MAX` | `60` | Aynı IP'den çalışan kaydı sınırı |
| `LOGIN_RATE_LIMIT_WINDOW_MINUTES` | `15` | Bu sınırların süresi (dakika) |
| `SEED_ADMIN_*` | — | `db:seed` ile açılacak ilk admin bilgileri |
| `STORAGE_DIR` | `./storage` | Video, kapak ve sertifika dosyalarının klasörü |
| `MEDIA_SIGNING_SECRET` | — | Medya bağlantısı imza değeri, en az 32 karakter |
| `MEDIA_URL_TTL_MINUTES` | `240` | Medya bağlantısının geçerlilik süresi |
| `PUBLIC_BASE_URL` | boş | Medya bağlantılarının başına eklenecek sunucu adresi |
| `VIDEO_COMPLETION_THRESHOLD` | `0.95` | Tamamlanma eşiği |
| `PROGRESS_MAX_GAP_SECONDS` | `60` | Bu süreden uzun aralar izlenmiş sayılmaz |
| `PROGRESS_CATCH_UP_RATIO` | `0.1` | Ağ gecikmesi payı |
| `CERTIFICATE_NUMBER_PREFIX` | `AKK` | Sertifika numarası öneki |
| `CERTIFICATE_LOGO_PATH` | boş | Sertifikaya basılacak logo (PNG/JPG); boşsa `assets/logo/akkas-isg-logo.png` |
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
  modules/videos/        admin video yönetimi, çalışan izleme, ilerleme doğrulaması (progress.ts)
  modules/media/         imzalı medya bağlantılarıyla dosya sunumu
  modules/certificates/  sertifika oluşturma, listeleme, PDF
  lib/certificatePdf.ts  sertifika PDF şablonu
                         (her modül: routes.ts → service.ts (iş kuralları) → Prisma)
  generated/prisma/      Prisma istemcisi (otomatik üretilir, git'e girmez)
  app.ts, server.ts
prisma/
  schema.prisma, migrations/, seed.ts
assets/fonts/            sertifika yazı tipi (Inter, OFL lisansı)
scripts/                create-admin.ts, add-video.ts
tests/
```

Kurallar: iş kuralları `service.ts` dosyalarındadır; route dosyaları yalnızca doğrulama ve yanıtla ilgilenir. Kod İngilizce, kullanıcıya dönen mesajlar Türkçedir.

## API

Tüm uç noktalar `/api/v1` altındadır. Hata biçimi her yerde aynıdır:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Kullanıcı adı veya şifre hatalı.", "details": [] } }
```

**Dil:** Mesajlar varsayılan olarak Türkçedir. İstek `Accept-Language: en` başlığıyla gelirse hata mesajları, alan hataları ve kayıt mesajı İngilizce döner (`src/lib/i18n.ts`). Yeni bir kullanıcı mesajı eklenince İngilizcesi de oraya eklenmelidir; `tests/i18n.test.ts` eksik çeviriyi yakalar. Sertifika PDF'i her zaman Türkçedir.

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
- Giriş denemesi sınırında yalnızca **başarısız** denemeler sayılır; başarılı girişler hak eksiltmez. Aynı IP'den aynı kullanıcı adına 15 dakikada 10 hatalı denemeden sonra o hesap için denemeler durur; diğer çalışanlar etkilenmez. Aynı IP'den toplam 100 hatalı denemeden sonra o IP'den tüm denemeler durur. Fabrikadaki çalışanlar aynı internet bağlantısını kullanabildiği için bu sınır yüksek tutulmuştur. Sınır aşılınca `429 TOO_MANY_ATTEMPTS` döner. Sayaçlar sunucu belleğindedir, sunucu yeniden başlatılınca sıfırlanır.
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
| `POST` | `/admin/managers` | `{ companyCode, companyName, username, firstName, lastName, password? }` → 201 `{ manager, temporaryPassword? }` |
| `GET` | `/admin/managers/:id` | Detay |
| `POST` | `/admin/managers/:id/reset-password` | `{ password? }` → `{ temporaryPassword? }` |
| `PATCH` | `/admin/managers/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }` |

- Firma bilgileri **firma kodu** ve **firma unvanından** oluşur; ikisini de admin, yetkili oluştururken girer. Firma kodu sistemde yoksa firma kaydı girilen unvanla açılır. Kod varsa (ör. yetkili değişiminde) firmanın unvanı girilen unvanla güncellenir. Unvan sertifikalara basılır; daha önce verilmiş sertifikalardaki unvan değişmez.
- Firma yetkilisi ve çalışan, firmalarının kodunu ve unvanını `GET /auth/me` yanıtındaki `company` alanından görür.
- Her firmada en fazla **bir aktif yetkili** olur (`COMPANY_HAS_MANAGER`). Yetkili değişince eski hesap pasife alınır, sonra yenisi oluşturulur. Kural eşzamanlı isteklerde de veritabanı kilidiyle korunur.
- Şifre boş bırakılırsa sistem 10 karakterlik geçici şifre üretir ve **yalnızca o yanıtta bir kez** döner. Admin şifreyi kendisi girdiyse yanıtta şifre dönmez.
- Yeni yetkili ve şifresi sıfırlanan kullanıcı ilk girişte şifresini değiştirmek zorundadır. Sıfırlama ve pasife alma tüm oturumları kapatır.

### Firma yetkilisi: çalışanlar (`COMPANY_MANAGER`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/company/employees` | Liste. `?status=PENDING\|ACTIVE\|PASSIVE`, `?search=`, `?page=&pageSize=` |
| `GET` | `/company/employees/summary` | `{ active, pending, passive, pendingCertificates }` sayıları |
| `GET` | `/company/employees/:id` | Detay |
| `POST` | `/company/employees/:id/approve` | Onay bekleyen kaydı onayla |
| `POST` | `/company/employees/:id/reject` | Onay bekleyen kaydı reddet → 204; kayıt silinir, kullanıcı adı serbest kalır |
| `PATCH` | `/company/employees/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }`; pasif çalışanın ilerleme ve sertifikaları korunur |
| `POST` | `/company/employees/:id/reset-password` | `{ password? }` → `{ temporaryPassword? }` |

| `GET` | `/company/employees/:id/progress` | `{ employee, videos }`: her videoda `progress` (`status`, `percent`, `completedAt`) ve `certificate` |

- **Firma izolasyonu:** firma bilgisi her zaman oturumdaki yetkiliden alınır. Başka firmanın çalışanı `404` olarak görünür.
- İlerleme listesinde tüm aktif videolar yer alır. Pasif veya silinmiş bir video ise yalnızca çalışanın o videoda kaydı varsa görünür (tamamlanmış eğitime sonradan sertifika verilebilsin diye).
- Onay bekleyen kayıt pasife alınamaz ve şifresi sıfırlanamaz (`EMPLOYEE_PENDING`); onaylanır veya reddedilir.

### Admin: videolar (`ADMIN`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/admin/videos` | Liste (`?status=ACTIVE\|PASSIVE`, `?search=`, sayfalama). Her videoda `completedCount` |
| `PATCH` | `/admin/videos/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }` |
| `GET` | `/admin/videos/:id` | Detay: `{ video, totalCompleted, companies: [{ company, employees: [{ ..., completedAt, certificate }] }] }` |
| `PATCH` | `/admin/videos/:id` | `{ title?, description? }` |
| `PUT` | `/admin/videos/:id/cover` | Kapak yükle: `multipart/form-data`, alan adı `cover`; JPEG, PNG veya WebP, en fazla 5 MB |
| `DELETE` | `/admin/videos/:id/cover` | Kapağı kaldır |
| `DELETE` | `/admin/videos/:id` | Siler → 204 |

- **Pasif** video çalışanlara görünmez; çalışanın ilerlemesi korunur, video tekrar aktif olunca kaldığı yerden devam eder.
- Detay ekranında videoyu tamamlayan çalışanlar firma unvanına göre gruplanır; her çalışanda tamamlama tarihi ve sertifikası (oluşturulduysa) görünür.
- Başlık değişince eğitim listeleri yeni başlığı gösterir. Daha önce verilmiş sertifikalardaki eğitim adı değişmez.
- Kapak görselinin türü dosya uzantısına göre değil, dosyanın içeriğine bakılarak belirlenir. Kapak değiştirilince eski dosya sunucudan silinir.
- **Silme** aslında arşivlemedir: video admin dahil herkesin listesinden kalkar ve geri alınamaz. İzleme kayıtları ve verilmiş sertifikalar korunur.

### Çalışan: video izleme (`EMPLOYEE`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/my/videos` | Aktif videolar; her birinde `progress: { status, percent, lastPositionSeconds, maxVerifiedSeconds, completedAt }` |
| `GET` | `/my/videos/:id` | Detay + `streamUrl` (imzalı izleme bağlantısı) + `progress` + `certificate` |
| `POST` | `/my/videos/:id/progress` | `{ positionSeconds }` → `{ progress }` |

`status` değerleri: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`. Videolarda `certificate` alanı da döner: `COMPLETED` olduğu halde `certificate: null` ise uygulama "Yöneticinizin sertifika oluşturması bekleniyor" uyarısını gösterir.

**Mobil uygulamanın uyması gerekenler:**

- Oynatma başlarken (konum `lastPositionSeconds`), oynatma sırasında yaklaşık **15 saniyede bir** ve duraklatınca ilerleme bildirimi gönderilir.
- İleri sarma ve oynatma hızı değiştirme kapalıdır. Kullanıcı yalnızca `maxVerifiedSeconds` noktasına kadar ileri atlayabilir; geri sarmak serbesttir.
- `streamUrl` süreli bir bağlantıdır (varsayılan 4 saat); süresi dolarsa detay yeniden istenir.

**Sunucudaki doğrulama** (`src/modules/videos/progress.ts`):

- "Kaldığı yer" (`lastPositionSeconds`) her bildirimde kaydedilir.
- "Doğrulanmış izleme" (`maxVerifiedSeconds`), iki bildirim arasında gerçekte geçen süre × 1,1 kadar ilerleyebilir. %10'luk pay ağ gecikmesiyle geride kalan süreyi telafi eder. İleri sarma, sahte konum veya süre geçmeden art arda gönderilen bildirimler hiçbir şey kazandırmaz.
- İki bildirim arası 60 saniyeden uzunsa (uygulama kapandı, bağlantı koptu) aradaki süre izlenmiş sayılmaz.
- Doğrulanmış izleme videonun **%95**'ine ulaşınca video tamamlanır. Tamamlanma geri gitmez; video tekrar izlenebilir.
- Aynı videoya eşzamanlı bildirimler (ör. iki cihaz) satır kilidiyle sıraya girer.

### Sertifikalar

**Firma yetkilisi (`COMPANY_MANAGER`):**

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/company/certificates/pending` | Eğitimi tamamlamış ama sertifikası olmayan `{ employee, video, completedAt }` kayıtları |
| `POST` | `/company/certificates` | `{ items: [{ employeeId, videoId }] }` (1–100 adet) → 201 `{ certificates }` |
| `GET` | `/company/certificates` | Liste (`?employeeId=`, `?videoId=`, `?search=` ad/eğitim/numara, sayfalama) |
| `GET` | `/company/certificates/:id` | Detay + `pdfUrl` |

**Çalışan (`EMPLOYEE`):**

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/my/certificates` | Sertifikalarım (en yeni önce), her birinde `pdfUrl` |
| `GET` | `/my/certificates/:id` | Detay + `pdfUrl` |

Kurallar:

- Sertifika yalnızca **tamamlanmış** eğitim için ve çalışan-eğitim başına **bir kez** oluşturulur. Pasif çalışana ve silinmiş videoyu tamamlamış çalışana da oluşturulabilir.
- **Toplu oluşturma ya hep ya hiç** çalışır: seçilenlerden biri bile uygun değilse hiçbiri oluşmaz. `409 CERTIFICATE_NOT_ALLOWED` döner ve `details` içinde her sorunlu seçim ile sebebi yer alır (`NOT_COMPLETED`, `ALREADY_ISSUED`, `EMPLOYEE_NOT_FOUND`, `VIDEO_NOT_FOUND`).
- Numara her yıl baştan başlar ve kesintisiz ilerler: `AKK-2026-000001`. Yıl Türkiye saatine göre belirlenir.
- Sertifikadaki bilgiler (ad soyad, firma unvanı, eğitim adı ve süresi, tamamlanma tarihi, yetkilinin adı) oluşturulduğu an sabitlenir; sonradan yapılan değişiklikler sertifikayı etkilemez.
- Sertifikalar süresizdir.
- PDF, sertifika oluşturulunca `STORAGE_DIR/certificates/` klasörüne yazılır. Dosya yoksa ilk detay isteğinde yeniden üretilir. Şablon `src/lib/certificatePdf.ts` dosyasındadır; Türkçe karakterler için Inter yazı tipi kullanılır (`assets/fonts`, SIL Open Font License).
- Mobil uygulama "Paylaş" için `pdfUrl` üzerinden dosyayı indirir ve telefonun paylaşım menüsünü açar.

### Medya dosyaları

Videolar ve kapak görselleri sunucudaki `STORAGE_DIR` klasöründe durur ve herkese açık adresle sunulmaz. API'nin döndüğü `streamUrl` / `coverUrl` bağlantıları `GET /media/<dosya>?exp=&sig=` biçimindedir: `MEDIA_SIGNING_SECRET` ile imzalanır ve `MEDIA_URL_TTL_MINUTES` sonra geçersiz olur. `Range` istekleri desteklenir, yani oynatıcı videoyu parça parça indirir. Bağlantıların başına `PUBLIC_BASE_URL` eklenir.

### Video ekleme (elle)

Videolar şimdilik komutla eklenir. Komut dosyayı `STORAGE_DIR` içine kopyalar ve veritabanına kaydeder:

```bash
npm run add-video -- --file ./yangin.mp4 --title "Yangın Güvenliği" \
  --description "Temel yangın önlemleri" --cover ./kapak.jpg --order 1
```

| Parametre | Açıklama |
| --- | --- |
| `--file` | Video dosyası (`.mp4`, `.m4v`, `.mov`). Mobil uyumluluk için H.264 MP4 önerilir |
| `--title` | Başlık |
| `--description` | Açıklama (isteğe bağlı) |
| `--cover` | Kapak görseli (`.jpg`, `.png`, `.webp`, isteğe bağlı) |
| `--duration` | Süre (saniye). Verilmezse `ffprobe` ile okunur (sunucuda ffmpeg kurulu olmalı) |
| `--order` | Listedeki sıra (küçük olan önce) |
| `--passive` | Video pasif eklenir; admin uygulamadan aktif yapar |
