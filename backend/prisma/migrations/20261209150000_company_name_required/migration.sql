-- Unvanı boş kalmış eski firma kayıtlarına (yalnızca geliştirme ortamında olabilir) firma kodu yazılır
UPDATE "companies" SET "name" = "code" WHERE "name" IS NULL;

-- AlterTable
ALTER TABLE "companies" ALTER COLUMN "name" SET NOT NULL;
