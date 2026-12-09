# AKKAŞ İSG

Firmaların çalışanlarına iş sağlığı ve güvenliği eğitim videolarını izleten ve tamamlanan eğitimler için sertifika veren mobil uygulama.

| Klasör | İçerik | Teknoloji |
| --- | --- | --- |
| `backend/` | REST API ve iş kuralları | Node.js, TypeScript, Express, PostgreSQL, Prisma |
| `mobile/` | iOS ve Android uygulaması (sonraki adım) | React Native, Expo, TypeScript |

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

## Geliştirme durumu

- [x] Backend altyapısı: proje yapısı, veritabanı şeması, giriş/oturum, şifre değiştirme
- [x] Kullanıcı yönetimi: yetkili oluşturma, çalışan kaydı ve onayı, pasife alma, şifre sıfırlama
- [x] Video modülü: listeleme, aktif/pasif/arşiv, izleme ilerlemesi ve sunucu doğrulaması
- [x] Sertifika modülü: tekli/toplu oluşturma, PDF, indirme
- [ ] Operasyon API'si entegrasyonu
- [ ] Mobil uygulama
