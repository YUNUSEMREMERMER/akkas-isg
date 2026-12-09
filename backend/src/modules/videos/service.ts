import type { Prisma } from "../../generated/prisma/client.js";
import { VideoStatus } from "../../generated/prisma/enums.js";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { signedMediaUrl } from "../../lib/storage.js";
import { NotFoundError } from "../../lib/errors.js";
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
