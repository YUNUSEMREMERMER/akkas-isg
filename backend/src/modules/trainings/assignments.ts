import { Prisma } from "../../generated/prisma/client.js";
import { Role, TrainingStatus, UserStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";

/**
 * Firma–eğitim ataması (yalnızca admin). Firma yalnızca kendisine atanan eğitimleri görür.
 * Atamalar iki yönden de yönetilir: bir eğitimin firmaları ve bir firmanın eğitimleri.
 * Kayıt, gönderilen listenin tamamıyla değiştirilir (listede olmayanların ataması kaldırılır).
 * Atama kaldırılınca tamamlanmalar ve verilmiş sertifikalar geçerli kalır.
 */

const notArchived = { status: { not: TrainingStatus.ARCHIVED } } satisfies Prisma.TrainingWhereInput;

const activeManager = {
  where: { role: Role.COMPANY_MANAGER, status: UserStatus.ACTIVE },
  select: { firstName: true, lastName: true },
  take: 1,
} satisfies Prisma.Company$usersArgs;

async function assertTraining(id: string) {
  const found = await prisma.training.findFirst({ where: { id, ...notArchived }, select: { id: true } });
  if (!found) throw new NotFoundError("Eğitim bulunamadı.");
}

async function assertCompany(id: string) {
  const found = await prisma.company.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw new NotFoundError("Firma bulunamadı.");
}

/** Tüm firmalar, her birinin bu eğitime atanıp atanmadığıyla */
export async function trainingCompanies(trainingId: string) {
  await assertTraining(trainingId);
  const companies = await prisma.company.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      users: activeManager,
      trainings: { where: { trainingId }, select: { assignedAt: true } },
    },
    orderBy: { name: "asc" },
  });
  return companies.map(({ users, trainings, ...c }) => ({
    ...c,
    manager: users[0] ?? null,
    assigned: trainings.length > 0,
    assignedAt: trainings[0]?.assignedAt ?? null,
  }));
}

/** Silinmemiş tüm eğitimler, her birinin bu firmaya atanıp atanmadığıyla */
export async function companyTrainings(companyId: string) {
  await assertCompany(companyId);
  const trainings = await prisma.training.findMany({
    where: notArchived,
    select: {
      id: true,
      title: true,
      status: true,
      _count: { select: { videos: { where: { archivedAt: null } } } },
      companies: { where: { companyId }, select: { assignedAt: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return trainings.map(({ _count, companies, ...t }) => ({
    ...t,
    videoCount: _count.videos,
    assigned: companies.length > 0,
    assignedAt: companies[0]?.assignedAt ?? null,
  }));
}

/** Eğitimin atandığı firmaları verilen listeyle değiştirir. */
export async function setTrainingCompanies(trainingId: string, companyIds: string[], adminId: string) {
  await assertTraining(trainingId);
  const ids = [...new Set(companyIds)];
  const known = await prisma.company.count({ where: { id: { in: ids } } });
  if (known !== ids.length) throw new ValidationError(null, "Listede bulunamayan bir firma var.");
  await prisma.$transaction([
    prisma.companyTraining.deleteMany({ where: { trainingId, companyId: { notIn: ids } } }),
    prisma.companyTraining.createMany({
      data: ids.map((companyId) => ({ companyId, trainingId, assignedById: adminId })),
      skipDuplicates: true,
    }),
  ]);
  return trainingCompanies(trainingId);
}

/** Firmaya atanan eğitimleri verilen listeyle değiştirir. */
export async function setCompanyTrainings(companyId: string, trainingIds: string[], adminId: string) {
  await assertCompany(companyId);
  const ids = [...new Set(trainingIds)];
  const known = await prisma.training.count({ where: { id: { in: ids }, ...notArchived } });
  if (known !== ids.length) throw new ValidationError(null, "Listede bulunamayan bir eğitim var.");
  await prisma.$transaction([
    prisma.companyTraining.deleteMany({ where: { companyId, trainingId: { notIn: ids } } }),
    prisma.companyTraining.createMany({
      data: ids.map((trainingId) => ({ companyId, trainingId, assignedById: adminId })),
      skipDuplicates: true,
    }),
  ]);
  return companyTrainings(companyId);
}
