# AKKAŞ İSG

Firmaların çalışanlarına iş sağlığı ve güvenliği eğitim videolarını izleten ve tamamlanan eğitimler için sertifika veren mobil uygulama.

| Klasör | İçerik | Teknoloji |
| --- | --- | --- |
| `backend/` | REST API ve iş kuralları | Node.js, TypeScript, Express, PostgreSQL, Prisma |
| `mobile/` | iOS ve Android uygulaması | React Native, Expo (SDK 58), TypeScript |

Kullanıcı türleri: **Admin**, **Firma yetkilisi**, **Firma çalışanı**. Ayrıntılar proje raporundadır.

## Hızlı başlangıç

```bash
docker compose up -d          # PostgreSQL'i başlatır
cd backend
cp .env.example .env          # SEED_ADMIN_PASSWORD ve JWT_ACCESS_SECRET değerlerini doldurun
npm install
npx prisma migrate deploy     # Veritabanı tablolarını oluşturur
npm run db:seed               # İlk admin hesabını oluşturur
npm run dev                   # http://localhost:3000
```

Ayrıntılar için [backend/README.md](backend/README.md).

Mobil uygulamayı telefonda çalıştırmak için [mobile/README.md](mobile/README.md).

## Ortamlar

| Ortam | Adres | Branch | Veri |
| --- | --- | --- | --- |
| Canlı | `https://akkas-isg.213-32-21-117.sslip.io` | `main` | Yalnızca gerçek firmalar, çalışanlar ve videolar. Her gece yedeklenir. |
| Test | `https://akkas-isg-test.213-32-21-117.sslip.io` | `develop` | Yalnızca test verisi. Canlıyla hiçbir veri veya dosya paylaşmaz. Yedeklenmez. |

Backend değişiklikleri GitHub'a gönderilince testler çalışır, geçerse ilgili ortama kendiliğinden yayınlanır. Her değişiklik önce `develop`'a gönderilip test ortamında denenir, sorun yoksa `main`'e birleştirilir:

```bash
git checkout develop && git pull && git am 00NN-....patch && git push && rm 00NN-....patch
# test ortamında denendikten sonra:
git checkout main && git pull && git merge --ff-only develop && git push && git checkout develop
```

Sunucu kurulumu, video/eğitim ekleme, admin açma, yedek ve sorun giderme: [backend/deploy/README.md](backend/deploy/README.md). Mobil derleme (`apk:release`, `apk:staging`): [mobile/README.md](mobile/README.md).

## Geliştirme durumu

- [x] Backend altyapısı: proje yapısı, veritabanı şeması, giriş/oturum, şifre değiştirme
- [x] Kullanıcı yönetimi: yetkili oluşturma, çalışan kaydı ve onayı, pasife alma, şifre sıfırlama
- [x] Eğitim modülü: çok videolu eğitimler, sıralı izleme, aktif/pasif/arşiv, izleme ilerlemesi ve sunucu doğrulaması
- [x] Sertifika modülü: tekli/toplu oluşturma, PDF, indirme
- [x] Mobil: proje kurulumu, oturum yönetimi, giriş/kayıt/şifre ekranları, rol bazlı menüler
- [x] Mobil: admin ekranları (yetkililer, eğitimler)
- [x] Mobil: firma yetkilisi ekranları (ana sayfa, çalışanlar, sertifikalar)
- [x] Mobil: çalışan ekranları (eğitimler, video oynatıcı, sertifikalarım)
- [x] Telefonda uçtan uca deneme, uygulama simgesi ve logo
- [x] Türkçe / İngilizce dil desteği
- [x] Koyu tema
- [x] v2 tasarım (markalı ve premium görünüm)
- [x] Sunucuya kurulum: canlı ve test ortamı, HTTPS, otomatik yayın, gece yedeği
- [ ] Mağaza yayını
