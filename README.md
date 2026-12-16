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
- [ ] Sunucuya kurulum, mağaza yayını
