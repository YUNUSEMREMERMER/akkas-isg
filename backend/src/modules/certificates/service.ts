import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { Role, UserStatus } from "../../generated/prisma/enums.js";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import { signedMediaUrl, storageRoot } from "../../lib/storage.js";
import { renderCertificatePdf } from "../../lib/certificatePdf.js";
import { AppError, ConflictError, NotFoundError } from "../../lib/errors.js";
import type { Page } from "../../lib/validation.js";
import type { listCertificatesSchema } from "./schemas.js";

const certificateSelect = {
  id: true,
  certificateNumber: true,
  userId: true,
  trainingId: true,
  issuedAt: true,
  completedAt: true,
  employeeFullName: true,
  companyName: true,
  trainingTitle: true,
  trainingDurationSeconds: true,
  issuerFullName: true,
  pdfKey: true,
} satisfies Prisma.CertificateSelect;

type CertificateRow = Prisma.CertificateGetPayload<{ select: typeof certificateSelect }>;

/** API yanıtı: depolama anahtarı yerine imzalı PDF bağlantısı (PDF henüz hazır değilse null). */
function present({ pdfKey, userId, ...cert }: CertificateRow) {
  return { ...cert, employeeId: userId, pdfUrl: pdfKey ? signedMediaUrl(pdfKey) : null };
}

const fullName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName}`;

function istanbulYear(date: Date): number {
  return Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Istanbul", year: "numeric" }).format(date));
}

// ---------------------------------------------------------------- PDF

async function fileExists(key: string) {
  try {
    return (await stat(path.join(storageRoot, key))).isFile();
  } catch {
    return false;
  }
}

/** PDF yoksa (ilk kez veya dosya silinmişse) sertifikadaki sabit bilgilerden üretir. */
async function ensurePdf(cert: CertificateRow): Promise<CertificateRow> {
  if (cert.pdfKey && (await fileExists(cert.pdfKey))) return cert;

  const key = `certificates/${cert.id}.pdf`;
  const pdf = await renderCertificatePdf({ ...cert, logoPath: env.CERTIFICATE_LOGO_PATH });
  await mkdir(path.join(storageRoot, "certificates"), { recursive: true });
  await writeFile(path.join(storageRoot, key), pdf);
  return prisma.certificate.update({ where: { id: cert.id }, data: { pdfKey: key }, select: certificateSelect });
}

// ---------------------------------------------------------------- Firma yetkilisi

/** Eğitimi tamamlamış ama sertifikası olmayan kayıtlar (firma kimliği SQL parametresi olarak geçer). */
const pendingFrom = (companyId: string) => Prisma.sql`
  FROM training_completions tc
  JOIN users u ON u.id = tc."userId"
  JOIN trainings t ON t.id = tc."trainingId"
  WHERE u."companyId" = ${companyId}::uuid
    AND u.role = 'EMPLOYEE'
    AND u.status IN ('ACTIVE', 'PASSIVE')
    AND NOT EXISTS (SELECT 1 FROM certificates c WHERE c."userId" = tc."userId" AND c."trainingId" = tc."trainingId")`;

export async function countPendingCertificates(companyId: string): Promise<number> {
  const [row] = await prisma.$queryRaw<[{ count: bigint }]>`SELECT count(*) AS count ${pendingFrom(companyId)}`;
  return Number(row?.count ?? 0);
}

/**
 * Sertifikaya basılacak eğitim süresi: eğitimde bulunan videolardan çalışanın tamamladıklarının toplamı
 * (eğitimi tamamladıktan sonra eklenen video, çalışanın izlemediği süreyi sertifikaya eklemez).
 */
const certifiedDuration = (userIdSql: Prisma.Sql, trainingIdSql: Prisma.Sql) => Prisma.sql`
  (SELECT COALESCE(sum(v."durationSeconds"), 0)::int FROM videos v
   JOIN video_progresses p ON p."videoId" = v.id AND p."userId" = ${userIdSql} AND p."completedAt" IS NOT NULL
   WHERE v."trainingId" = ${trainingIdSql} AND v."archivedAt" IS NULL)`;

/** Eğitimi tamamlamış ama sertifikası henüz oluşturulmamış çalışan-eğitim çiftleri. */
export async function listPendingCertificates(companyId: string, page: number, pageSize: number) {
  const rows = await prisma.$queryRaw<
    {
      employeeId: string;
      firstName: string;
      lastName: string;
      username: string;
      employeeStatus: string;
      trainingId: string;
      title: string;
      trainingStatus: string;
      durationSeconds: number;
      completedAt: Date;
    }[]
  >`
    SELECT u.id AS "employeeId", u."firstName", u."lastName", u.username, u.status::text AS "employeeStatus",
           t.id AS "trainingId", t.title, t.status::text AS "trainingStatus",
           ${certifiedDuration(Prisma.sql`u.id`, Prisma.sql`t.id`)} AS "durationSeconds", tc."completedAt"
    ${pendingFrom(companyId)}
    ORDER BY tc."completedAt" ASC, u."firstName" ASC
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

  const items = rows.map((r) => ({
    employee: { id: r.employeeId, firstName: r.firstName, lastName: r.lastName, username: r.username, status: r.employeeStatus },
    training: { id: r.trainingId, title: r.title, status: r.trainingStatus, durationSeconds: r.durationSeconds },
    completedAt: r.completedAt,
  }));
  return { items, total: await countPendingCertificates(companyId), page, pageSize };
}

interface CertificateRequest {
  employeeId: string;
  trainingId: string;
}

/**
 * Tek veya toplu sertifika oluşturur. Seçilenlerin hepsi uygunsa hepsi birden oluşturulur;
 * biri bile uygun değilse hiçbiri oluşturulmaz ve sorunlu seçimler `details` içinde listelenir.
 * Sertifikadaki bilgiler oluşturulduğu an sabitlenir.
 */
export async function createCertificates(companyId: string, issuerId: string, requested: CertificateRequest[]) {
  const items = [...new Map(requested.map((i) => [`${i.employeeId}:${i.trainingId}`, i])).values()];
  const employeeIds = [...new Set(items.map((i) => i.employeeId))];
  const trainingIds = [...new Set(items.map((i) => i.trainingId))];
  const now = new Date();

  const created = await prisma
    .$transaction(async (tx) => {
      const [company, issuer, employees, trainings, completions, existing] = await Promise.all([
        tx.company.findUniqueOrThrow({ where: { id: companyId } }),
        tx.user.findUniqueOrThrow({ where: { id: issuerId } }),
        tx.user.findMany({
          where: {
            id: { in: employeeIds },
            companyId,
            role: Role.EMPLOYEE,
            status: { in: [UserStatus.ACTIVE, UserStatus.PASSIVE] },
          },
        }),
        tx.training.findMany({ where: { id: { in: trainingIds } } }),
        tx.trainingCompletion.findMany({ where: { userId: { in: employeeIds }, trainingId: { in: trainingIds } } }),
        tx.certificate.findMany({ where: { userId: { in: employeeIds }, trainingId: { in: trainingIds } } }),
      ]);

      const employeeById = new Map(employees.map((e) => [e.id, e]));
      const trainingById = new Map(trainings.map((t) => [t.id, t]));
      const key = (u: string, t: string) => `${u}:${t}`;
      const completedAt = new Map(completions.map((c) => [key(c.userId, c.trainingId), c.completedAt]));
      const issued = new Set(existing.map((c) => key(c.userId!, c.trainingId)));

      const problems: { employeeId: string; trainingId: string; code: string; message: string }[] = [];
      for (const i of items) {
        const problem = !employeeById.has(i.employeeId)
          ? { code: "EMPLOYEE_NOT_FOUND", message: "Çalışan bulunamadı." }
          : !trainingById.has(i.trainingId)
            ? { code: "TRAINING_NOT_FOUND", message: "Eğitim bulunamadı." }
            : issued.has(key(i.employeeId, i.trainingId))
              ? { code: "ALREADY_ISSUED", message: "Bu eğitim için sertifika zaten oluşturulmuş." }
              : !completedAt.has(key(i.employeeId, i.trainingId))
                ? { code: "NOT_COMPLETED", message: "Çalışan bu eğitimi henüz tamamlamadı." }
                : null;
        if (problem) problems.push({ ...i, ...problem });
      }
      if (problems.length) {
        throw new AppError(
          409,
          "CERTIFICATE_NOT_ALLOWED",
          problems.length === 1 ? problems[0]!.message : "Seçilen eğitimlerden bazıları için sertifika oluşturulamıyor.",
          problems,
        );
      }

      // Bu yılın sertifika numaralarını tek seferde ve kesintisiz ayırır
      const year = istanbulYear(now);
      const [counter] = await tx.$queryRaw<[{ lastNumber: number }]>`
        INSERT INTO certificate_counters (year, "lastNumber") VALUES (${year}, ${items.length})
        ON CONFLICT (year) DO UPDATE SET "lastNumber" = certificate_counters."lastNumber" + ${items.length}
        RETURNING "lastNumber"`;
      const first = counter!.lastNumber - items.length + 1;

      const durations = await tx.$queryRaw<{ userId: string; trainingId: string; seconds: number }[]>`
        SELECT r."userId", r."trainingId", ${certifiedDuration(Prisma.sql`r."userId"`, Prisma.sql`r."trainingId"`)} AS seconds
        FROM unnest(${items.map((i) => i.employeeId)}::uuid[], ${items.map((i) => i.trainingId)}::uuid[]) AS r("userId", "trainingId")`;
      const durationOf = new Map(durations.map((d) => [key(d.userId, d.trainingId), d.seconds]));

      return tx.certificate.createManyAndReturn({
        data: items.map((i, idx) => {
          const employee = employeeById.get(i.employeeId)!;
          const training = trainingById.get(i.trainingId)!;
          return {
            certificateNumber: `${env.CERTIFICATE_NUMBER_PREFIX}-${year}-${String(first + idx).padStart(6, "0")}`,
            userId: employee.id,
            trainingId: training.id,
            companyId,
            issuedById: issuerId,
            issuedAt: now,
            employeeFullName: fullName(employee),
            companyName: company.name,
            trainingTitle: training.title,
            trainingDurationSeconds: durationOf.get(key(i.employeeId, i.trainingId)) ?? 0,
            completedAt: completedAt.get(key(i.employeeId, i.trainingId))!,
            issuerFullName: fullName(issuer),
          };
        }),
        select: certificateSelect,
      });
    })
    .catch((err: unknown) => {
      // Aynı anda iki istek aynı sertifikayı oluşturmaya çalışırsa
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ConflictError("ALREADY_ISSUED", "Bu eğitim için sertifika zaten oluşturulmuş.");
      }
      throw err;
    });

  // PDF'ler kayıttan sonra üretilir; üretim başarısız olursa ilk indirmede tekrar denenir
  const withPdf = await Promise.all(
    created.map((c) =>
      ensurePdf(c).catch((err) => {
        logger.error({ err, certificateId: c.id }, "Sertifika PDF'i üretilemedi");
        return c;
      }),
    ),
  );
  return withPdf.map(present);
}

export async function listCompanyCertificates(
  companyId: string,
  query: z.infer<typeof listCertificatesSchema>,
): Promise<Page<ReturnType<typeof present>>> {
  const where: Prisma.CertificateWhereInput = {
    companyId,
    ...(query.employeeId && { userId: query.employeeId }),
    ...(query.trainingId && { trainingId: query.trainingId }),
    ...(query.search && {
      OR: [
        { employeeFullName: { contains: query.search, mode: "insensitive" } },
        { trainingTitle: { contains: query.search, mode: "insensitive" } },
        { certificateNumber: { contains: query.search, mode: "insensitive" } },
      ],
    }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.certificate.findMany({
      where,
      select: certificateSelect,
      orderBy: { issuedAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.certificate.count({ where }),
  ]);
  return { items: rows.map(present), total, page: query.page, pageSize: query.pageSize };
}

export async function getCompanyCertificate(companyId: string, id: string) {
  const cert = await prisma.certificate.findFirst({ where: { id, companyId }, select: certificateSelect });
  if (!cert) throw new NotFoundError("Sertifika bulunamadı.");
  return present(await ensurePdf(cert));
}

// ---------------------------------------------------------------- Çalışan

export async function listMyCertificates(userId: string) {
  const rows = await prisma.certificate.findMany({
    where: { userId },
    select: certificateSelect,
    orderBy: { issuedAt: "desc" },
  });
  return rows.map(present);
}

export async function getMyCertificate(userId: string, id: string) {
  const cert = await prisma.certificate.findFirst({ where: { id, userId }, select: certificateSelect });
  if (!cert) throw new NotFoundError("Sertifika bulunamadı.");
  return present(await ensurePdf(cert));
}

/** Eğitim listelerinde gösterilecek kısa sertifika bilgisi (trainingId → sertifika). */
export async function certificatesByTraining(userId: string) {
  const rows = await prisma.certificate.findMany({
    where: { userId },
    select: { id: true, trainingId: true, certificateNumber: true, issuedAt: true },
  });
  return new Map(rows.map(({ trainingId, ...c }) => [trainingId, c]));
}
