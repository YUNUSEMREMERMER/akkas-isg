-- Eğitimler: bir eğitim bir veya daha çok videodan oluşur; sertifika eğitime verilir.
-- Mevcut her video, aynı kimlikle tek videolu bir eğitime dönüştürülür; izleme kayıtları,
-- tamamlanmalar ve sertifikalar korunur.

-- RenameEnum
ALTER TYPE "VideoStatus" RENAME TO "TrainingStatus";

-- CreateTable
CREATE TABLE "trainings" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "coverImageKey" TEXT,
    "status" "TrainingStatus" NOT NULL DEFAULT 'ACTIVE',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_completions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "training_completions_pkey" PRIMARY KEY ("id")
);

-- Veri: her video kendi kimliğiyle bir eğitim olur
INSERT INTO "trainings" ("id", "title", "description", "coverImageKey", "status", "sortOrder", "archivedAt", "createdAt", "updatedAt")
SELECT "id", "title", "description", "coverImageKey", "status", "sortOrder", "archivedAt", "createdAt", "updatedAt" FROM "videos";

INSERT INTO "training_completions" ("id", "userId", "trainingId", "completedAt")
SELECT gen_random_uuid(), "userId", "videoId", "completedAt" FROM "video_progresses" WHERE "completedAt" IS NOT NULL;

-- AlterTable: videolar eğitime bağlanır; durum, açıklama, kapak ve sıra eğitime taşındı
DROP INDEX "videos_status_sortOrder_idx";
ALTER TABLE "videos" ADD COLUMN "trainingId" UUID, ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
UPDATE "videos" SET "trainingId" = "id", "archivedAt" = NULL;
ALTER TABLE "videos" ALTER COLUMN "trainingId" SET NOT NULL, ALTER COLUMN "position" DROP DEFAULT;
ALTER TABLE "videos" DROP COLUMN "status", DROP COLUMN "description", DROP COLUMN "coverImageKey", DROP COLUMN "sortOrder";

-- AlterTable: sertifika eğitime verilir
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_videoId_fkey";
DROP INDEX "certificates_userId_videoId_key";
ALTER TABLE "certificates" RENAME COLUMN "videoId" TO "trainingId";
ALTER TABLE "certificates" RENAME COLUMN "videoTitle" TO "trainingTitle";
ALTER TABLE "certificates" RENAME COLUMN "videoDurationSeconds" TO "trainingDurationSeconds";

-- CreateIndex
CREATE INDEX "trainings_status_sortOrder_idx" ON "trainings"("status", "sortOrder");

-- CreateIndex
CREATE INDEX "videos_trainingId_position_idx" ON "videos"("trainingId", "position");

-- CreateIndex
CREATE INDEX "training_completions_trainingId_idx" ON "training_completions"("trainingId");

-- CreateIndex
CREATE UNIQUE INDEX "training_completions_userId_trainingId_key" ON "training_completions"("userId", "trainingId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_userId_trainingId_key" ON "certificates"("userId", "trainingId");

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_completions" ADD CONSTRAINT "training_completions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_completions" ADD CONSTRAINT "training_completions_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
