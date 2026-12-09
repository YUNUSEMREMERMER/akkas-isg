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
  videoId: true,
  issuedAt: true,
  completedAt: true,
  employeeFullName: true,
  companyName: true,
  videoTitle: true,
  videoDurationSeconds: true,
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

/** Tamamlanmış ama sertifikası olmayan kayıtlar (firma kimliği SQL parametresi olarak geçer). */
const pendingFrom = (companyId: string) => Prisma.sql`
  FROM video_progresses p
  JOIN users u ON u.id = p."userId"
  JOIN videos v ON v.id = p."videoId"
  WHERE p."completedAt" IS NOT NULL
    AND u."companyId" = ${companyId}::uuid
    AND u.role = 'EMPLOYEE'
    AND u.status IN ('ACTIVE', 'PASSIVE')
    AND NOT EXISTS (SELECT 1 FROM certificates c WHERE c."userId" = p."userId" AND c."videoId" = p."videoId")`;

export async function countPendingCertificates(companyId: string): Promise<number> {
  const [row] = await prisma.$queryRaw<[{ count: bigint }]>`SELECT count(*) AS count ${pendingFrom(companyId)}`;
  return Number(row?.count ?? 0);
}

/** Eğitimi tamamlamış ama sertifikası henüz oluşturulmamış çalışan-video çiftleri. */
export async function listPendingCertificates(companyId: string, page: number, pageSize: number) {
  const rows = await prisma.$queryRaw<
    {
      employeeId: string;
      firstName: string;
      lastName: string;
      username: string;
      employeeStatus: string;
      videoId: string;
      title: string;
      videoStatus: string;
      durationSeconds: number;
      completedAt: Date;
    }[]
  >`
    SELECT u.id AS "employeeId", u."firstName", u."lastName", u.username, u.status::text AS "employeeStatus",
           v.id AS "videoId", v.title, v.status::text AS "videoStatus", v."durationSeconds", p."completedAt"
    ${pendingFrom(companyId)}
    ORDER BY p."completedAt" ASC, u."firstName" ASC
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

  const items = rows.map((r) => ({
    employee: { id: r.employeeId, firstName: r.firstName, lastName: r.lastName, username: r.username, status: r.employeeStatus },
    video: { id: r.videoId, title: r.title, status: r.videoStatus, durationSeconds: r.durationSeconds },
    completedAt: r.completedAt,
  }));
  return { items, total: await countPendingCertificates(companyId), page, pageSize };
}

interface CertificateRequest {
  employeeId: string;
  videoId: string;
}

/**
 * Tek veya toplu sertifika oluşturur. Seçilenlerin hepsi uygunsa hepsi birden oluşturulur;
 * biri bile uygun değilse hiçbiri oluşturulmaz ve sorunlu seçimler `details` içinde listelenir.
 * Sertifikadaki bilgiler oluşturulduğu an sabitlenir.
 */
export async function createCertificates(companyId: string, issuerId: string, requested: CertificateRequest[]) {
  const items = [...new Map(requested.map((i) => [`${i.employeeId}:${i.videoId}`, i])).values()];
  const employeeIds = [...new Set(items.map((i) => i.employeeId))];
  const videoIds = [...new Set(items.map((i) => i.videoId))];
  const now = new Date();

  const created = await prisma
    .$transaction(async (tx) => {
      const [company, issuer, employees, videos, progresses, existing] = await Promise.all([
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
        tx.video.findMany({ where: { id: { in: videoIds } } }),
        tx.videoProgress.findMany({
          where: { userId: { in: employeeIds }, videoId: { in: videoIds }, completedAt: { not: null } },
        }),
        tx.certificate.findMany({ where: { userId: { in: employeeIds }, videoId: { in: videoIds } } }),
      ]);

      const employeeById = new Map(employees.map((e) => [e.id, e]));
      const videoById = new Map(videos.map((v) => [v.id, v]));
      const key = (u: string, v: string) => `${u}:${v}`;
      const completedAt = new Map(progresses.map((p) => [key(p.userId, p.videoId), p.completedAt!]));
      const issued = new Set(existing.map((c) => key(c.userId, c.videoId)));

      const problems: { employeeId: string; videoId: string; code: string; message: string }[] = [];
      for (const i of items) {
        const problem = !employeeById.has(i.employeeId)
          ? { code: "EMPLOYEE_NOT_FOUND", message: "Çalışan bulunamadı." }
          : !videoById.has(i.videoId)
            ? { code: "VIDEO_NOT_FOUND", message: "Video bulunamadı." }
            : issued.has(key(i.employeeId, i.videoId))
              ? { code: "ALREADY_ISSUED", message: "Bu eğitim için sertifika zaten oluşturulmuş." }
              : !completedAt.has(key(i.employeeId, i.videoId))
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

      return tx.certificate.createManyAndReturn({
        data: items.map((i, idx) => {
          const employee = employeeById.get(i.employeeId)!;
          const video = videoById.get(i.videoId)!;
          return {
            certificateNumber: `${env.CERTIFICATE_NUMBER_PREFIX}-${year}-${String(first + idx).padStart(6, "0")}`,
            userId: employee.id,
            videoId: video.id,
            companyId,
            issuedById: issuerId,
            issuedAt: now,
            employeeFullName: fullName(employee),
            // Firma unvanı operasyon API'si entegrasyonuyla dolacak; o zamana kadar firma kodu yazılır
            companyName: company.name ?? company.code,
            videoTitle: video.title,
            videoDurationSeconds: video.durationSeconds,
            completedAt: completedAt.get(key(i.employeeId, i.videoId))!,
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
    ...(query.videoId && { videoId: query.videoId }),
    ...(query.search && {
      OR: [
        { employeeFullName: { contains: query.search, mode: "insensitive" } },
        { videoTitle: { contains: query.search, mode: "insensitive" } },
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

/** Videolar listesinde gösterilecek kısa sertifika bilgisi (videoId → sertifika). */
export async function certificatesByVideo(userId: string) {
  const rows = await prisma.certificate.findMany({
    where: { userId },
    select: { id: true, videoId: true, certificateNumber: true, issuedAt: true },
  });
  return new Map(rows.map(({ videoId, ...c }) => [videoId, c]));
}
