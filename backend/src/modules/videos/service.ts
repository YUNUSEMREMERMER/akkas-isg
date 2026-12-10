import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "../../generated/prisma/client.js";
import { Role, VideoStatus } from "../../generated/prisma/enums.js";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { signedMediaUrl, storageRoot } from "../../lib/storage.js";
import { AppError, NotFoundError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import type { Page } from "../../lib/validation.js";
import { applyHeartbeat, summarizeProgress, type ProgressRules } from "./progress.js";
import { certificatesByVideo } from "../certificates/service.js";

export const progressRules: ProgressRules = {
  completionThreshold: env.VIDEO_COMPLETION_THRESHOLD,
  maxGapSeconds: env.PROGRESS_MAX_GAP_SECONDS,
  catchUpRatio: env.PROGRESS_CATCH_UP_RATIO,
};

const videoSelect = {
  id: true,
  title: true,
  description: true,
  coverImageKey: true,
  durationSeconds: true,
  status: true,
  sortOrder: true,
  createdAt: true,
} satisfies Prisma.VideoSelect;

type VideoRow = Prisma.VideoGetPayload<{ select: typeof videoSelect }>;

/** Depolama anahtarı yerine imzalı kapak bağlantısı döner. */
function presentVideo({ coverImageKey, ...video }: VideoRow) {
  return { ...video, coverUrl: coverImageKey ? signedMediaUrl(coverImageKey) : null };
}

const videoOrder: Prisma.VideoOrderByWithRelationInput[] = [{ sortOrder: "asc" }, { createdAt: "asc" }];

// ---------------------------------------------------------------- Admin

export async function adminListVideos(query: {
  status?: "ACTIVE" | "PASSIVE";
  search?: string;
  page: number;
  pageSize: number;
}): Promise<Page<ReturnType<typeof presentVideo> & { completedCount: number }>> {
  const where: Prisma.VideoWhereInput = {
    status: query.status ?? { in: [VideoStatus.ACTIVE, VideoStatus.PASSIVE] },
    ...(query.search && { title: { contains: query.search, mode: "insensitive" } }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.video.findMany({
      where,
      select: { ...videoSelect, _count: { select: { progresses: { where: { completedAt: { not: null } } } } } },
      orderBy: videoOrder,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.video.count({ where }),
  ]);
  const items = rows.map(({ _count, ...v }) => ({ ...presentVideo(v), completedCount: _count.progresses }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

/** Arşivlenmiş ("silinmiş") videolar admin için de yoktur. */
async function findManageableVideo(id: string) {
  const video = await prisma.video.findFirst({
    where: { id, status: { not: VideoStatus.ARCHIVED } },
    select: videoSelect,
  });
  if (!video) throw new NotFoundError("Video bulunamadı.");
  return video;
}

/**
 * Admin video detayı: video bilgileri ve videoyu tamamlayan çalışanlar, firmalarına göre gruplanmış.
 * Her çalışan için tamamlama tarihi ve sertifika (oluşturulduysa) döner.
 */
export async function adminGetVideo(id: string) {
  const video = await findManageableVideo(id);
  const [completions, certificates] = await Promise.all([
    prisma.videoProgress.findMany({
      where: { videoId: id, completedAt: { not: null }, user: { role: Role.EMPLOYEE } },
      select: {
        completedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            username: true,
            status: true,
            company: { select: { id: true, code: true, name: true } },
          },
        },
      },
      orderBy: { completedAt: "desc" },
    }),
    prisma.certificate.findMany({
      where: { videoId: id },
      select: { id: true, userId: true, certificateNumber: true, issuedAt: true },
    }),
  ]);

  const certByUser = new Map(certificates.map(({ userId, ...c }) => [userId, c]));
  type Group = {
    company: { id: string; code: string; name: string };
    employees: {
      id: string;
      firstName: string;
      lastName: string;
      username: string;
      status: string;
      completedAt: Date;
      certificate: { id: string; certificateNumber: string; issuedAt: Date } | null;
    }[];
  };
  const groups = new Map<string, Group>();
  for (const { completedAt, user } of completions) {
    if (!user.company) continue;
    let group = groups.get(user.company.id);
    if (!group) groups.set(user.company.id, (group = { company: user.company, employees: [] }));
    const { company: _c, ...employee } = user;
    group.employees.push({ ...employee, completedAt: completedAt!, certificate: certByUser.get(user.id) ?? null });
  }

  return {
    video: presentVideo(video),
    totalCompleted: completions.length,
    companies: [...groups.values()].sort((a, b) => a.company.name.localeCompare(b.company.name, "tr")),
  };
}

/** Başlık ve açıklamayı günceller. Daha önce verilmiş sertifikalardaki eğitim adı değişmez. */
export async function adminUpdateVideo(id: string, data: { title?: string; description?: string | null }) {
  await findManageableVideo(id);
  const video = await prisma.video.update({ where: { id }, data, select: videoSelect });
  return presentVideo(video);
}

/** Dosyanın ilk baytlarından gerçek görsel türünü belirler (uzantıya/başlığa güvenilmez). */
export function detectImageType(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

async function removeStoredFile(key: string | null) {
  if (!key) return;
  await unlink(path.join(storageRoot, key)).catch((err: NodeJS.ErrnoException) => {
    if (err.code !== "ENOENT") logger.warn({ err, key }, "Eski dosya silinemedi");
  });
}

/** Kapak görselini değiştirir (JPEG, PNG veya WebP). Eski kapak dosyası silinir. */
export async function adminSetCover(id: string, file: Buffer) {
  const current = await findManageableVideo(id);
  const type = detectImageType(file);
  if (!type) {
    throw new AppError(400, "INVALID_IMAGE", "Kapak görseli JPEG, PNG veya WebP biçiminde olmalı.");
  }
  const key = `covers/${randomUUID()}.${type}`;
  await mkdir(path.join(storageRoot, "covers"), { recursive: true });
  await writeFile(path.join(storageRoot, key), file);
  const video = await prisma.video.update({ where: { id }, data: { coverImageKey: key }, select: videoSelect });
  await removeStoredFile(current.coverImageKey);
  return presentVideo(video);
}

export async function adminRemoveCover(id: string) {
  const current = await findManageableVideo(id);
  const video = await prisma.video.update({ where: { id }, data: { coverImageKey: null }, select: videoSelect });
  await removeStoredFile(current.coverImageKey);
  return presentVideo(video);
}

export async function adminSetVideoStatus(id: string, status: "ACTIVE" | "PASSIVE") {
  await findManageableVideo(id);
  const video = await prisma.video.update({ where: { id }, data: { status }, select: videoSelect });
  return presentVideo(video);
}

/**
 * Silme = arşivleme: video herkesten gizlenir ve geri alınamaz; izleme kayıtları ve
 * verilmiş sertifikalar korunur.
 */
export async function adminArchiveVideo(id: string): Promise<void> {
  await findManageableVideo(id);
  await prisma.video.update({ where: { id }, data: { status: VideoStatus.ARCHIVED, archivedAt: new Date() } });
}

// ---------------------------------------------------------------- Çalışan

const progressSelect = {
  lastPositionSeconds: true,
  maxVerifiedSeconds: true,
  completedAt: true,
} satisfies Prisma.VideoProgressSelect;

/** Çalışanın göreceği videolar: yalnızca aktif olanlar, kendi ilerlemesiyle. */
export async function listMyVideos(userId: string) {
  const [videos, certificates] = await Promise.all([
    prisma.video.findMany({
      where: { status: VideoStatus.ACTIVE },
      select: { ...videoSelect, progresses: { where: { userId }, select: progressSelect } },
      orderBy: videoOrder,
    }),
    certificatesByVideo(userId),
  ]);
  return videos.map(({ progresses, ...v }) => ({
    ...presentVideo(v),
    progress: summarizeProgress(progresses[0] ?? null, v.durationSeconds),
    // Tamamlanmış ama null ise: "Yöneticinizin sertifika oluşturması bekleniyor"
    certificate: certificates.get(v.id) ?? null,
  }));
}

async function findActiveVideo(id: string) {
  const video = await prisma.video.findFirst({
    where: { id, status: VideoStatus.ACTIVE },
    select: { ...videoSelect, videoKey: true },
  });
  if (!video) throw new NotFoundError("Video bulunamadı veya artık yayında değil.");
  return video;
}

/** Video detayı + kısa süreli imzalı izleme bağlantısı + kaldığı yer. */
export async function getMyVideo(userId: string, id: string) {
  const { videoKey, ...video } = await findActiveVideo(id);
  const [progress, certificates] = await Promise.all([
    prisma.videoProgress.findUnique({ where: { userId_videoId: { userId, videoId: id } }, select: progressSelect }),
    certificatesByVideo(userId),
  ]);
  return {
    ...presentVideo(video),
    streamUrl: signedMediaUrl(videoKey),
    progress: summarizeProgress(progress, video.durationSeconds),
    certificate: certificates.get(video.id) ?? null,
  };
}

/**
 * İlerleme bildirimi. Aynı çalışanın aynı video için eşzamanlı bildirimleri (ör. iki cihaz)
 * satır kilidiyle sıraya girer; böylece hiçbir güncelleme kaybolmaz.
 */
export async function recordProgress(userId: string, videoId: string, positionSeconds: number) {
  const video = await findActiveVideo(videoId);
  const now = new Date();

  const saved = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO video_progresses (id, "userId", "videoId", "updatedAt")
      VALUES (gen_random_uuid(), ${userId}::uuid, ${videoId}::uuid, now())
      ON CONFLICT ("userId", "videoId") DO NOTHING`;
    await tx.$queryRaw`
      SELECT id FROM video_progresses WHERE "userId" = ${userId}::uuid AND "videoId" = ${videoId}::uuid FOR UPDATE`;
    const current = await tx.videoProgress.findUniqueOrThrow({ where: { userId_videoId: { userId, videoId } } });

    const next = applyHeartbeat(current, positionSeconds, video.durationSeconds, now, progressRules);
    return tx.videoProgress.update({ where: { id: current.id }, data: next, select: progressSelect });
  });

  return summarizeProgress(saved, video.durationSeconds);
}

// ---------------------------------------------------------------- Firma yetkilisi

/**
 * Bir çalışanın eğitim bazında ilerlemesi. Aktif videoların hepsi listelenir; pasif veya
 * arşivlenmiş videolar ise yalnızca çalışanın o videoda kaydı varsa görünür (ör. tamamladığı
 * ama sonradan kaldırılan bir eğitim için sertifika oluşturulabilsin diye).
 */
export async function employeeVideoProgress(employeeId: string) {
  const [videos, certificates] = await Promise.all([
    prisma.video.findMany({
      where: {
        OR: [{ status: VideoStatus.ACTIVE }, { progresses: { some: { userId: employeeId } } }],
      },
      select: { ...videoSelect, progresses: { where: { userId: employeeId }, select: progressSelect } },
      orderBy: videoOrder,
    }),
    certificatesByVideo(employeeId),
  ]);
  return videos.map(({ progresses, coverImageKey: _c, ...v }) => ({
    ...v,
    progress: summarizeProgress(progresses[0] ?? null, v.durationSeconds),
    // Tamamlanmış ve null ise yetkili "Sertifika oluştur" butonunu görür
    certificate: certificates.get(v.id) ?? null,
  }));
}
