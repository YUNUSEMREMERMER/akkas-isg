-- Çalışan hesabını silerse verilmiş sertifikaları firmanın İSG kaydı olarak kalır:
-- sertifikadaki kullanıcı bağlantısı boşalır, ad-soyad ve eğitim bilgileri sertifikada zaten saklıdır.
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_userId_fkey";
ALTER TABLE "certificates" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
