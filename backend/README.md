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
| `npm run reset-admin-password` | Unutulan admin şifresini sıfırlar (aşağıda) |
| `npm run add-training` | Yeni eğitim açar (aşağıda) |
| `npm run add-video` | Eğitime video ekler (aşağıda) |
| `npm run list-trainings` | Eğitimleri, id'lerini ve videolarını listeler |

### Admin hesabı açma

Admin hesapları uygulama içinden açılmaz. Şifre komut geçmişinde görünmesin diye ortam değişkeninden okunur:

```bash
ADMIN_PASSWORD='GucluSifre2026' npm run create-admin -- mehmet Mehmet Akkaş
```

### Admin şifresini sıfırlama

Adminin unuttuğu şifre de sunucudan sıfırlanır (yetkili ve çalışan şifreleri uygulamadan sıfırlanır). Şifre verilmezse geçici şifre üretilir ve ekrana bir kez yazılır. Her iki durumda admin ilk girişte yeni şifre belirler ve açık oturumları kapanır:

```bash
npm run reset-admin-password -- mehmet                              # geçici şifre üretir
ADMIN_PASSWORD='YeniSifre2026' npm run reset-admin-password -- mehmet # verilen şifreyi kurar
```


## Canlı ortam

Backend sunucuda Docker ile çalışır. Backend değişiklikleri testleri geçince kendiliğinden yayınlanır: `develop` → test ortamı, `main` → canlı ortam. Kurulum, video ekleme, yedekler ve geri dönüş: [`deploy/README.md`](deploy/README.md).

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
  modules/trainings/     eğitimler: admin yönetimi, çalışan izleme, sıralı kilit ve tamamlanma (state.ts)
  modules/videos/        izleme ilerlemesinin doğrulaması (progress.ts)
  modules/media/         imzalı medya bağlantılarıyla dosya sunumu
  modules/certificates/  sertifika oluşturma, listeleme, PDF
  lib/certificatePdf.ts  sertifika PDF şablonu
                         (her modül: routes.ts → service.ts (iş kuralları) → Prisma)
  generated/prisma/      Prisma istemcisi (otomatik üretilir, git'e girmez)
  app.ts, server.ts
prisma/
  schema.prisma, migrations/, seed.ts
assets/fonts/            sertifika yazı tipi (Inter, OFL lisansı)
scripts/                create-admin.ts, add-training.ts, add-video.ts, list-trainings.ts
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
| `DELETE` | `/auth/me` | `{ password }` yalnızca çalışan: hesabı kalıcı olarak siler (oturumlar, ilerleme, tamamlanmalar dahil) → 204. Verilmiş sertifikalar firmada kalır (`employeeId: null`). Yetkili/admin → 403 `ACCOUNT_DELETE_NOT_ALLOWED` |
| `GET` | `/health` | Sunucu ve veritabanı durumu (`/api/v1` dışında) |

Korumalı isteklerde `Authorization: Bearer <accessToken>` gönderilir.

Kurallar:

- Kullanıcı adı tüm sistemde benzersiz ve büyük/küçük harf duyarsızdır. `İ`, `I` ve `ı` aynı kabul edilir, böylece Türkçe/İngilizce klavye farkı girişi engellemez.
- Şifre en az 8 karakter olur, harf ve rakam içerir.
- Giriş denemesi sınırında yalnızca **başarısız** denemeler sayılır; başarılı girişler hak eksiltmez. Aynı IP'den aynı kullanıcı adına 15 dakikada 10 hatalı denemeden sonra o hesap için denemeler durur; diğer çalışanlar etkilenmez. Aynı IP'den toplam 100 hatalı denemeden sonra o IP'den tüm denemeler durur. Fabrikadaki çalışanlar aynı internet bağlantısını kullanabildiği için bu sınır yüksek tutulmuştur. Sınır aşılınca `429 TOO_MANY_ATTEMPTS` döner. Sayaçlar sunucu belleğindedir, sunucu yeniden başlatılınca sıfırlanır.
- Hesap durumu yalnızca şifre doğruysa söylenir: onay bekleyen çalışana `ACCOUNT_PENDING` (`details.manager`: onayı verecek yetkilinin adı), pasif kullanıcıya `ACCOUNT_PASSIVE` döner.
- `mustChangePassword` açıksa yalnızca `/auth/me`, `/auth/change-password` ve `/auth/logout` çalışır; diğer korumalı işlemler `PASSWORD_CHANGE_REQUIRED` döner.
- Kullanıcının durumu her istekte veritabanından okunur; pasife alınan kullanıcı anında engellenir.
- Yenileme anahtarları veritabanında hash'li tutulur ve her kullanımda yenilenir. İptal edilmiş bir anahtar tekrar kullanılırsa kullanıcının tüm oturumları kapatılır.
- Şifre değişince diğer cihazlardaki oturumlar kapanır.

### Çalışan kaydı

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `POST` | `/auth/register` | `{ companyCode, username, firstName, lastName, password }` → 201, hesap `PENDING`; yanıttaki `manager` onayı verecek yetkilinin adıdır |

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
- Firma yetkilisi ve çalışan, firmalarının kodunu ve unvanını `GET /auth/me` yanıtındaki `company` alanından görür. `company.manager` firmanın aktif yetkilisinin adıdır (`{ firstName, lastName }`, yoksa `null`); çalışan uygulamada yetkilisinin adını buradan görür.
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

| `GET` | `/company/employees/:id/progress` | `{ employee, trainings }`: her eğitimde `progress`, `certificate` ve sıralı `videos` (her birinin `progress`'i) |

- **Firma izolasyonu:** firma bilgisi her zaman oturumdaki yetkiliden alınır. Başka firmanın çalışanı `404` olarak görünür.
- İlerleme listesinde tüm aktif eğitimler yer alır. Pasif veya silinmiş bir eğitim ise yalnızca çalışanın o eğitimde kaydı varsa görünür (tamamlanmış eğitime sonradan sertifika verilebilsin diye).
- Onay bekleyen kayıt pasife alınamaz ve şifresi sıfırlanamaz (`EMPLOYEE_PENDING`); onaylanır veya reddedilir.

### Eğitimler ve videolar

Sertifika **eğitime** verilir. Bir eğitim bir veya daha çok videodan oluşur:

- Videolar **sırayla** izlenir: bir video, kendinden önceki videoların hepsi tamamlanınca açılır. Kilitli video istenirse `403 VIDEO_LOCKED` döner.
- Eğitim, içindeki videoların hepsi tamamlanınca **tamamlanır**. Tamamlanma zamanı, videoların en son tamamlananının zamanıdır. Tamamlanma `training_completions` tablosuna bir kez yazılır ve geri alınmaz.
- Tamamlanmış eğitime sonradan video eklenirse eğitim tamamlanmış kalır; çalışan yeni videoyu isterse izler (videolar kilitsizdir). Eğitimi henüz bitirmemiş çalışan için yeni video da şarttır.
- Eğitimden bir video silinirse o video artık şart değildir; kalan videoların hepsini bitirmiş çalışanların eğitimi hemen tamamlanır. Eğitimin son videosu silinemez (`409 LAST_VIDEO`); bunun yerine eğitim silinir.
- Bir video tek bir eğitime aittir. Aynı video iki eğitimde gerekiyorsa dosya ikinci kez eklenir.
- Çalışan, aktif ve en az bir videosu olan eğitimleri görür.

### Admin: eğitimler (`ADMIN`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/admin/trainings` | Liste (`?status=ACTIVE\|PASSIVE`, `?search=`, sayfalama). Her eğitimde `videoCount`, `durationSeconds`, `completedCount`, `companyCount` (0 = hiçbir firmaya atanmamış) |
| `PATCH` | `/admin/trainings/:id/status` | `{ status: "ACTIVE" \| "PASSIVE" }` |
| `GET` | `/admin/trainings/:id` | Detay: `{ training, videos, totalCompleted, companies: [{ company, employees: [{ ..., completedAt, certificate }] }] }` |
| `PATCH` | `/admin/trainings/:id` | `{ title?, description? }` |
| `PUT` | `/admin/trainings/:id/video-order` | `{ videoIds }`: eğitimdeki videoların hepsi, yeni sırasıyla → `{ videos }` |
| `PUT` | `/admin/trainings/:id/cover` | Kapak yükle: `multipart/form-data`, alan adı `cover`; JPEG, PNG veya WebP, en fazla 5 MB |
| `DELETE` | `/admin/trainings/:id/cover` | Kapağı kaldır |
| `DELETE` | `/admin/trainings/:id` | Siler → 204 |
| `GET` | `/admin/trainings/:id/companies` | Tüm firmalar: `{ items: [{ id, code, name, manager, assigned, assignedAt }] }` |
| `PUT` | `/admin/trainings/:id/companies` | `{ companyIds }`: eğitimi görecek firmaların tamamı (listede olmayanların ataması kalkar) |
| `GET` | `/admin/companies/:id/trainings` | Silinmemiş tüm eğitimler: `{ items: [{ id, title, status, videoCount, assigned, assignedAt }] }` |
| `PUT` | `/admin/companies/:id/trainings` | `{ trainingIds }`: firmanın göreceği eğitimlerin tamamı |
| `PATCH` | `/admin/videos/:id` | `{ title }` |
| `DELETE` | `/admin/videos/:id` | Videoyu eğitimden çıkarır → 204 |

- Eğitim ve videolar komutla eklenir (aşağıda); uygulamadan düzenlenir.
- **Pasif** eğitim çalışanlara görünmez; çalışanın ilerlemesi korunur, eğitim tekrar aktif olunca kaldığı yerden devam eder.
- Detay ekranında eğitimi tamamlayan çalışanlar firma unvanına göre gruplanır; her çalışanda tamamlama tarihi ve sertifikası (oluşturulduysa) görünür.
- Başlık değişince eğitim listeleri yeni başlığı gösterir. Daha önce verilmiş sertifikalardaki eğitim adı değişmez.
- Kapak görselinin türü dosya uzantısına göre değil, dosyanın içeriğine bakılarak belirlenir. Kapak değiştirilince eski dosya sunucudan silinir.
- **Silme** aslında arşivlemedir: eğitim (veya video) admin dahil herkesin listesinden kalkar ve geri alınamaz. İzleme kayıtları, tamamlanmalar ve verilmiş sertifikalar korunur.

### Çalışan: eğitimler ve video izleme (`EMPLOYEE`)

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/my/trainings` | Aktif eğitimler; her birinde `durationSeconds`, `progress` ve `certificate` |
| `GET` | `/my/trainings/:id` | `{ training, videos }`: videolar sırayla, her birinde `progress` ve `locked` |
| `GET` | `/my/videos/:id` | Video + `streamUrl` (imzalı izleme bağlantısı) + `progress` + `training` + `index` + `nextVideoId` |
| `POST` | `/my/videos/:id/progress` | `{ positionSeconds }` → `{ progress, trainingCompletedAt }` |

Eğitimin `progress` alanı: `{ status, percent, videoCount, completedVideoCount, completedAt, nextVideoId }`. Videonun `progress` alanı: `{ status, percent, lastPositionSeconds, maxVerifiedSeconds, completedAt }`. `status` değerleri: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`. Eğitim `COMPLETED` olduğu halde `certificate: null` ise uygulama "Yöneticinizin sertifika oluşturması bekleniyor" uyarısını gösterir.

**Mobil uygulamanın uyması gerekenler:**

- Oynatma başlarken (konum `lastPositionSeconds`), oynatma sırasında yaklaşık **15 saniyede bir** ve duraklatınca ilerleme bildirimi gönderilir.
- İleri sarma ve oynatma hızı değiştirme kapalıdır. Kullanıcı yalnızca `maxVerifiedSeconds` noktasına kadar ileri atlayabilir; geri sarmak serbesttir.
- `streamUrl` süreli bir bağlantıdır (varsayılan 4 saat); süresi dolarsa detay yeniden istenir.

**Sunucudaki doğrulama** (`src/modules/videos/progress.ts`, eğitim durumu `src/modules/trainings/state.ts`):

- "Kaldığı yer" (`lastPositionSeconds`) her bildirimde kaydedilir.
- "Doğrulanmış izleme" (`maxVerifiedSeconds`), iki bildirim arasında gerçekte geçen süre × 1,1 kadar ilerleyebilir. %10'luk pay ağ gecikmesiyle geride kalan süreyi telafi eder. İleri sarma, sahte konum veya süre geçmeden art arda gönderilen bildirimler hiçbir şey kazandırmaz.
- İki bildirim arası 60 saniyeden uzunsa (uygulama kapandı, bağlantı koptu) aradaki süre izlenmiş sayılmaz.
- Doğrulanmış izleme videonun **%95**'ine ulaşınca video tamamlanır. Tamamlanma geri gitmez; video tekrar izlenebilir.
- Kilitli videonun bildirimleri reddedilir (`403 VIDEO_LOCKED`).
- Aynı videoya eşzamanlı bildirimler (ör. iki cihaz) satır kilidiyle sıraya girer.

### Sertifikalar

**Firma yetkilisi (`COMPANY_MANAGER`):**

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/company/certificates/pending` | Eğitimi tamamlamış ama sertifikası olmayan `{ employee, training, completedAt }` kayıtları |
| `POST` | `/company/certificates` | `{ items: [{ employeeId, trainingId }] }` (1–100 adet) → 201 `{ certificates }` |
| `GET` | `/company/certificates` | Liste (`?employeeId=`, `?trainingId=`, `?search=` ad/eğitim/numara, sayfalama) |
| `GET` | `/company/certificates/:id` | Detay + `pdfUrl` |

**Çalışan (`EMPLOYEE`):**

| Yöntem | Yol | Açıklama |
| --- | --- | --- |
| `GET` | `/my/certificates` | Sertifikalarım (en yeni önce), her birinde `pdfUrl` |
| `GET` | `/my/certificates/:id` | Detay + `pdfUrl` |

Kurallar:

- Sertifika yalnızca **tamamlanmış** eğitim için ve çalışan-eğitim başına **bir kez** oluşturulur. Pasif çalışana ve silinmiş eğitimi tamamlamış çalışana da oluşturulabilir.
- **Toplu oluşturma ya hep ya hiç** çalışır: seçilenlerden biri bile uygun değilse hiçbiri oluşmaz. `409 CERTIFICATE_NOT_ALLOWED` döner ve `details` içinde her sorunlu seçim ile sebebi yer alır (`NOT_COMPLETED`, `ALREADY_ISSUED`, `EMPLOYEE_NOT_FOUND`, `TRAINING_NOT_FOUND`).
- Numara her yıl baştan başlar ve kesintisiz ilerler: `AKK-2026-000001`. Yıl Türkiye saatine göre belirlenir.
- Sertifikadaki eğitim süresi, eğitimde bulunan videolardan çalışanın tamamladıklarının toplamıdır (eğitimi bitirdikten sonra eklenen video süreye girmez).
- Sertifikadaki bilgiler (ad soyad, firma unvanı, eğitim adı ve süresi, tamamlanma tarihi, yetkilinin adı) oluşturulduğu an sabitlenir; sonradan yapılan değişiklikler sertifikayı etkilemez.
- Sertifikalar süresizdir.
- PDF, sertifika oluşturulunca `STORAGE_DIR/certificates/` klasörüne yazılır. Dosya yoksa ilk detay isteğinde yeniden üretilir. Şablon `src/lib/certificatePdf.ts` dosyasındadır; Türkçe karakterler için Inter yazı tipi kullanılır (`assets/fonts`, SIL Open Font License).
- Mobil uygulama "Paylaş" için `pdfUrl` üzerinden dosyayı indirir ve telefonun paylaşım menüsünü açar.

### Medya dosyaları

Videolar ve kapak görselleri sunucudaki `STORAGE_DIR` klasöründe durur ve herkese açık adresle sunulmaz. API'nin döndüğü `streamUrl` / `coverUrl` bağlantıları `GET /media/<dosya>?exp=&sig=` biçimindedir: `MEDIA_SIGNING_SECRET` ile imzalanır ve `MEDIA_URL_TTL_MINUTES` sonra geçersiz olur. `Range` istekleri desteklenir, yani oynatıcı videoyu parça parça indirir. Bağlantıların başına `PUBLIC_BASE_URL` eklenir.

### Eğitim ve video ekleme

Eğitimler ve videolar komutla eklenir; komutlar dosyaları `STORAGE_DIR` içine kopyalar ve veritabanına kaydeder. Sunucuda `backend` klasöründe çalıştırılır (ayarlar oradaki `.env` dosyasından okunur). Eklenen eğitim ve video sunucuyu yeniden başlatmadan uygulamada görünür.

**1. Eğitimi açın.** Videolar eklenirken çalışanlar yarım eğitim görmesin diye pasif açıp sonra uygulamadan aktif yapmanız önerilir:

```bash
npm run add-training -- --title "Yangın Güvenliği" --description "Temel yangın önlemleri" --cover ./kapak.jpg --order 1 --passive
# Eğitim açıldı: "Yangın Güvenliği" (PASSIVE) — id: 3f2c…
```

| Parametre | Açıklama |
| --- | --- |
| `--title` | Başlık (sertifikaya basılır) |
| `--description` | Açıklama (isteğe bağlı) |
| `--cover` | Kapak görseli (`.jpg`, `.png`, `.webp`, isteğe bağlı; uygulamadan da değiştirilebilir) |
| `--order` | Eğitim listesindeki sıra (küçük olan önce) |
| `--passive` | Eğitim pasif açılır; admin uygulamadan aktif yapar |

**2. Videoları sırayla ekleyin.** Eğitim id'si 1. adımın çıktısında veya `npm run list-trainings` listesindedir:

```bash
npm run add-video -- --training 3f2c… --file ./yangin-1.mp4 --title "Yangının sınıfları"
npm run add-video -- --training 3f2c… --file ./yangin-2.mp4 --title "Söndürücü kullanımı"
```

| Parametre | Açıklama |
| --- | --- |
| `--training` | Eğitim id'si |
| `--file` | Video dosyası (`.mp4`, `.m4v`, `.mov`). Mobil uyumluluk için H.264 MP4 önerilir |
| `--title` | Videonun başlığı |
| `--duration` | Süre (saniye). Verilmezse `ffprobe` ile okunur (sunucuda ffmpeg kurulu olmalı) |
| `--position` | Eğitim içindeki sıra (1 = ilk). Verilmezse sona eklenir. Sıra uygulamadan da değiştirilebilir |

**3.** Uygulamada Admin → Eğitimler'den eğitimi açın, **Firmalar** bölümünden eğitimi görecek firmaları seçin ve eğitimi **aktif** yapın.

**Eğitimi kimler görür?** Firma yalnızca adminin kendisine atadığı eğitimleri görür. Yeni eklenen eğitim hiçbir firmaya atanmamış gelir; yeni açılan firma da hiçbir eğitim görmez. Atama iki yerden yapılır: eğitim detayındaki **Firmalar** bölümü veya yetkili detayındaki **Eğitimler** bölümü. Atama kaldırılırsa çalışanlar eğitimi göremez ve yarım kalan videolara devam edemez; tamamlanmış eğitimler ve verilmiş sertifikalar geçerli kalır, tamamlanmış ama sertifikası verilmemiş eğitim için yetkili sertifikayı yine oluşturabilir.

Videonun telefonda hızlı başlaması için dosyayı bir kez şu komuttan geçirmeniz önerilir (kalite değişmez): `ffmpeg -i girdi.mp4 -c copy -movflags +faststart cikti.mp4`
