-- Firma–eğitim ataması: firma yalnızca kendisine atanan eğitimleri görür.
CREATE TABLE "company_trainings" (
    "companyId" UUID NOT NULL,
    "trainingId" UUID NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedById" UUID,

    CONSTRAINT "company_trainings_pkey" PRIMARY KEY ("companyId","trainingId")
);

CREATE INDEX "company_trainings_trainingId_idx" ON "company_trainings"("trainingId");

ALTER TABLE "company_trainings" ADD CONSTRAINT "company_trainings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "company_trainings" ADD CONSTRAINT "company_trainings_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "trainings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "company_trainings" ADD CONSTRAINT "company_trainings_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Mevcut düzen korunur: bugüne kadar her firma her eğitimi gördüğü için, var olan her firmaya
-- silinmemiş her eğitim atanır. Bundan sonra açılan firma ve eklenen eğitimler atanmadan gelir.
INSERT INTO "company_trainings" ("companyId", "trainingId")
SELECT c.id, t.id FROM "companies" c CROSS JOIN "trainings" t WHERE t.status <> 'ARCHIVED';
