import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "../../generated/prisma/client.js";
import { Role, TrainingStatus } from "../../generated/prisma/enums.js";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { signedMediaUrl, storageRoot } from "../../lib/storage.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import type { Page } from "../../lib/validation.js";
import { applyHeartbeat, summarizeProgress, type ProgressRules } from "../videos/progress.js";
import { certificatesByTraining } from "../certificates/service.js";
import { trainingState, videoOrder } from "./state.js";

export const progressRules: ProgressRules = {
  completionThreshold: env.VIDEO_COMPLETION_THRESHOLD,
  maxGapSeconds: env.PROGRESS_MAX_GAP_SECONDS,
  catchUpRatio: env.PROGRESS_CATCH_UP_RATIO,
};

type Db = Prisma.TransactionClient | typeof prisma;

const trainingSelect = {
  id: true,
  title: true,
  description: true,
  coverImageKey: true,
  status: true,
  sortOrder: true,
  createdAt: true,
} satisfies Prisma.TrainingSelect;

type TrainingRow = Prisma.TrainingGetPayload<{ select: typeof trainingSelect }>;

/** Depolama anahtarı yerine imzalı kapak bağlantısı döner. */
function presentTraining({ coverImageKey, ...training }: TrainingRow) {
  return { ...training, coverUrl: coverImageKey ? signedMediaUrl(coverImageKey) : null };
}

const trainingOrder: Prisma.TrainingOrderByWithRelationInput[] = [{ sortOrder: "asc" }, { createdAt: "asc" }];

/** Eğitimde bulunan (silinmemiş) videolar */
const currentVideos = { archivedAt: null } satisfies Prisma.VideoWhereInput;

const videoSelect = { id: true, title: true, durationSeconds: true, position: true } satisfies Prisma.VideoSelect;

const progressSelect = {
  lastPositionSeconds: true,
  maxVerifiedSeconds: true,
  completedAt: true,
} satisfies Prisma.VideoProgressSelect;

const sum = (videos: { durationSeconds: number }[]) => videos.reduce((s, v) => s + v.durationSeconds, 0);

/**
 * Eğitimdeki videoların hepsini tamamlamış ama tamamlanması henüz kaydedilmemiş çalışanlar için
 * tamamlanmayı yazar. Tamamlanma zamanı, eğitimdeki videoların en son tamamlananının zamanıdır.
 * userId verilmezse eğitimde kaydı olan herkes için bakılır (ör. bir video silindiğinde).
 */
export async function syncCompletions(db: Db, trainingId: string, userId?: string) {
  const users = userId
    ? Prisma.sql`SELECT ${userId}::uuid AS uid`
    : Prisma.sql`SELECT DISTINCT p."userId" AS uid FROM video_progresses p
                 JOIN videos v ON v.id = p."videoId" WHERE v."trainingId" = ${trainingId}::uuid`;
  await db.$executeRaw`
    INSERT INTO training_completions (id, "userId", "trainingId", "completedAt")
    SELECT gen_random_uuid(), u.uid, ${trainingId}::uuid, max(p."completedAt")
    FROM (${users}) u
    CROSS JOIN videos v
    LEFT JOIN video_progresses p ON p."videoId" = v.id AND p."userId" = u.uid
    WHERE v."trainingId" = ${trainingId}::uuid AND v."archivedAt" IS NULL
    GROUP BY u.uid
    HAVING count(*) > 0 AND count(p."completedAt") = count(*)
    ON CONFLICT ("userId", "trainingId") DO NOTHING`;
}

// ---------------------------------------------------------------- Admin

export async function adminListTrainings(query: {
  status?: "ACTIVE" | "PASSIVE";
  search?: string;
  page: number;
  pageSize: number;
}) {
  const where: Prisma.TrainingWhereInput = {
    status: query.status ?? { in: [TrainingStatus.ACTIVE, TrainingStatus.PASSIVE] },
    ...(query.search && { title: { contains: query.search, mode: "insensitive" } }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.training.findMany({
      where,
      select: {
        ...trainingSelect,
        videos: { where: currentVideos, select: { durationSeconds: true } },
        _count: { select: { completions: { where: { user: { role: Role.EMPLOYEE } } }, companies: true } },
      },
      orderBy: trainingOrder,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.training.count({ where }),
  ]);
  const items = rows.map(({ _count, videos, ...t }) => ({
    ...presentTraining(t),
    videoCount: videos.length,
    durationSeconds: sum(videos),
    completedCount: _count.completions,
    // 0 ise eğitimi hiçbir firma görmez: "Atanmadı"
    companyCount: _count.companies,
  }));
  return { items, total, page: query.page, pageSize: query.pageSize } satisfies Page<unknown>;
}

/** Arşivlenmiş ("silinmiş") eğitimler admin için de yoktur. */
async function findManageableTraining(id: string, db: Db = prisma) {
  const training = await db.training.findFirst({
    where: { id, status: { not: TrainingStatus.ARCHIVED } },
    select: trainingSelect,
  });
  if (!training) throw new NotFoundError("Eğitim bulunamadı.");
  return training;
}

/**
 * Admin eğitim detayı: eğitim bilgileri, sıralı videoları ve eğitimi tamamlayan çalışanlar
 * (firmalarına göre gruplanmış; tamamlama tarihi ve oluşturulduysa sertifikasıyla).
 */
export async function adminGetTraining(id: string) {
  const training = await findManageableTraining(id);
  const [videos, completions, certificates] = await Promise.all([
    prisma.video.findMany({ where: { trainingId: id, ...currentVideos }, select: videoSelect, orderBy: [...videoOrder] }),
    prisma.trainingCompletion.findMany({
      where: { trainingId: id, user: { role: Role.EMPLOYEE } },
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
      where: { trainingId: id },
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
    group.employees.push({ ...employee, completedAt, certificate: certByUser.get(user.id) ?? null });
  }

  return {
    training: { ...presentTraining(training), videoCount: videos.length, durationSeconds: sum(videos) },
    videos,
    totalCompleted: completions.length,
    companies: [...groups.values()].sort((a, b) => a.company.name.localeCompare(b.company.name, "tr")),
  };
}

/** Başlık ve açıklamayı günceller. Daha önce verilmiş sertifikalardaki eğitim adı değişmez. */
export async function adminUpdateTraining(id: string, data: { title?: string; description?: string | null }) {
  await findManageableTraining(id);
  return presentTraining(await prisma.training.update({ where: { id }, data, select: trainingSelect }));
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

function assertMediaWritable() {
  if (env.MEDIA_READ_ONLY) {
    throw new ForbiddenError("MEDIA_READ_ONLY", "Test ortamında kapak görseli değiştirilemez.");
  }
}

/** Kapak görselini değiştirir (JPEG, PNG veya WebP). Eski kapak dosyası silinir. */
export async function adminSetCover(id: string, file: Buffer) {
  assertMediaWritable();
  const current = await findManageableTraining(id);
  const type = detectImageType(file);
  if (!type) {
    throw new AppError(400, "INVALID_IMAGE", "Kapak görseli JPEG, PNG veya WebP biçiminde olmalı.");
  }
  const key = `covers/${randomUUID()}.${type}`;
  await mkdir(path.join(storageRoot, "covers"), { recursive: true });
  await writeFile(path.join(storageRoot, key), file);
  const training = await prisma.training.update({ where: { id }, data: { coverImageKey: key }, select: trainingSelect });
  await removeStoredFile(current.coverImageKey);
  return presentTraining(training);
}

export async function adminRemoveCover(id: string) {
  assertMediaWritable();
  const current = await findManageableTraining(id);
  const training = await prisma.training.update({ where: { id }, data: { coverImageKey: null }, select: trainingSelect });
  await removeStoredFile(current.coverImageKey);
  return presentTraining(training);
}

export async function adminSetTrainingStatus(id: string, status: "ACTIVE" | "PASSIVE") {
  await findManageableTraining(id);
  return presentTraining(await prisma.training.update({ where: { id }, data: { status }, select: trainingSelect }));
}

/**
 * Silme = arşivleme: eğitim herkesten gizlenir ve geri alınamaz; izleme kayıtları,
 * tamamlanmalar ve verilmiş sertifikalar korunur.
 */
export async function adminArchiveTraining(id: string): Promise<void> {
  await findManageableTraining(id);
  await prisma.training.update({ where: { id }, data: { status: TrainingStatus.ARCHIVED, archivedAt: new Date() } });
}

/** Videoların eğitim içindeki sırasını değiştirir. Eğitimdeki videoların hepsi, yeni sırasıyla gönderilir. */
export async function adminReorderVideos(id: string, videoIds: string[]) {
  return prisma.$transaction(async (tx) => {
    await findManageableTraining(id, tx);
    const videos = await tx.video.findMany({ where: { trainingId: id, ...currentVideos }, select: { id: true } });
    const current = new Set(videos.map((v) => v.id));
    if (videoIds.length !== current.size || new Set(videoIds).size !== videoIds.length || !videoIds.every((v) => current.has(v))) {
      throw new AppError(400, "INVALID_ORDER", "Eğitimdeki videoların hepsi, her biri bir kez gönderilmeli.");
    }
    await Promise.all(videoIds.map((videoId, position) => tx.video.update({ where: { id: videoId }, data: { position } })));
    return tx.video.findMany({ where: { trainingId: id, ...currentVideos }, select: videoSelect, orderBy: [...videoOrder] });
  });
}

async function findManageableVideo(id: string, db: Db = prisma) {
  const video = await db.video.findFirst({
    where: { id, ...currentVideos, training: { status: { not: TrainingStatus.ARCHIVED } } },
    select: { ...videoSelect, trainingId: true },
  });
  if (!video) throw new NotFoundError("Video bulunamadı.");
  return video;
}

export async function adminUpdateVideo(id: string, data: { title: string }) {
  await findManageableVideo(id);
  return prisma.video.update({ where: { id }, data, select: videoSelect });
}

/**
 * Videoyu eğitimden çıkarır (arşivler). Eğitimi henüz tamamlamamış çalışanlar için artık şart değildir;
 * kalan videoların hepsini tamamlamış olanların eğitimi hemen tamamlanır. Eğitimin son videosu silinemez.
 */
export async function adminArchiveVideo(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const video = await findManageableVideo(id, tx);
    await tx.$queryRaw`SELECT id FROM trainings WHERE id = ${video.trainingId}::uuid FOR UPDATE`;
    const remaining = await tx.video.count({ where: { trainingId: video.trainingId, ...currentVideos, id: { not: id } } });
    if (remaining === 0) {
      throw new ConflictError("LAST_VIDEO", "Eğitimin son videosu silinemez. Eğitimi silebilirsiniz.");
    }
    await tx.video.update({ where: { id }, data: { archivedAt: new Date() } });
    await syncCompletions(tx, video.trainingId);
  });
}

// ---------------------------------------------------------------- Çalışan

/** Kullanıcının firmasına atanmış eğitimler */
const assignedTo = (userId: string) =>
  ({ companies: { some: { company: { users: { some: { id: userId } } } } } }) satisfies Prisma.TrainingWhereInput;

/** Çalışanın göreceği eğitimler: aktif, en az bir videosu olan ve firmasına atanmış olanlar. */
const visibleTraining = (userId: string) =>
  ({
    status: TrainingStatus.ACTIVE,
    videos: { some: currentVideos },
    ...assignedTo(userId),
  }) satisfies Prisma.TrainingWhereInput;

const videosWithProgress = (userId: string) =>
  ({
    where: currentVideos,
    select: { ...videoSelect, progresses: { where: { userId }, select: progressSelect } },
    orderBy: [...videoOrder],
  }) satisfies Prisma.Training$videosArgs;

type LoadedVideo = { id: string; title: string; durationSeconds: number; position: number; progresses: { lastPositionSeconds: number; maxVerifiedSeconds: number; completedAt: Date | null }[] };

const stateOf = (videos: LoadedVideo[], completedAt: Date | null) =>
  trainingState(
    videos.map(({ progresses, ...v }) => ({ ...v, progress: progresses[0] ?? null })),
    completedAt,
  );

export async function listMyTrainings(userId: string) {
  const [trainings, certificates] = await Promise.all([
    prisma.training.findMany({
      where: visibleTraining(userId),
      select: {
        ...trainingSelect,
        videos: videosWithProgress(userId),
        completions: { where: { userId }, select: { completedAt: true } },
      },
      orderBy: trainingOrder,
    }),
    certificatesByTraining(userId),
  ]);
  return trainings.map(({ videos, completions, ...t }) => {
    const state = stateOf(videos, completions[0]?.completedAt ?? null);
    return {
      ...presentTraining(t),
      durationSeconds: state.durationSeconds,
      progress: state.progress,
      // Tamamlanmış ama null ise: "Yöneticinizin sertifika oluşturması bekleniyor"
      certificate: certificates.get(t.id) ?? null,
    };
  });
}

async function loadMyTraining(userId: string, id: string, db: Db = prisma) {
  const training = await db.training.findFirst({
    where: { id, ...visibleTraining(userId) },
    select: {
      ...trainingSelect,
      videos: videosWithProgress(userId),
      completions: { where: { userId }, select: { completedAt: true } },
    },
  });
  if (!training) throw new NotFoundError("Eğitim bulunamadı veya artık yayında değil.");
  const { videos, completions, ...t } = training;
  return { training: t, state: stateOf(videos, completions[0]?.completedAt ?? null) };
}

/** Eğitim detayı: sıralı videolar, her birinin ilerlemesi ve kilitli olup olmadığı. */
export async function getMyTraining(userId: string, id: string) {
  const [{ training, state }, certificates] = await Promise.all([loadMyTraining(userId, id), certificatesByTraining(userId)]);
  return {
    training: {
      ...presentTraining(training),
      durationSeconds: state.durationSeconds,
      progress: state.progress,
      certificate: certificates.get(training.id) ?? null,
    },
    videos: state.videos,
  };
}

/** Video eğitimde mi, eğitim yayında mı ve çalışan için açık mı? */
async function findAccessibleVideo(userId: string, videoId: string, db: Db = prisma) {
  const video = await db.video.findFirst({
    where: { id: videoId, ...currentVideos, training: visibleTraining(userId) },
    select: { id: true, trainingId: true, videoKey: true, durationSeconds: true },
  });
  if (!video) throw new NotFoundError("Video bulunamadı veya artık yayında değil.");
  const loaded = await loadMyTraining(userId, video.trainingId, db);
  const index = loaded.state.videos.findIndex((v) => v.id === videoId);
  const entry = loaded.state.videos[index]!;
  if (entry.locked) throw new ForbiddenError("VIDEO_LOCKED", "Bu videoyu izlemek için önce önceki videoları tamamlayın.");
  return { video, entry, index, ...loaded };
}

/** Video detayı + kısa süreli imzalı izleme bağlantısı + kaldığı yer + eğitimdeki yeri. */
export async function getMyVideo(userId: string, id: string) {
  const { video, entry, index, training, state } = await findAccessibleVideo(userId, id);
  return {
    ...entry,
    streamUrl: signedMediaUrl(video.videoKey),
    training: { id: training.id, title: training.title, videoCount: state.videos.length, progress: state.progress },
    index,
    nextVideoId: state.videos[index + 1]?.id ?? null,
  };
}

/**
 * İlerleme bildirimi. Aynı çalışanın aynı video için eşzamanlı bildirimleri (ör. iki cihaz)
 * satır kilidiyle sıraya girer; böylece hiçbir güncelleme kaybolmaz. Video tamamlandıysa
 * eğitimin tamamlanıp tamamlanmadığına bakılır.
 */
export async function recordProgress(userId: string, videoId: string, positionSeconds: number) {
  const { video } = await findAccessibleVideo(userId, videoId);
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
    const updated = await tx.videoProgress.update({ where: { id: current.id }, data: next, select: progressSelect });
    if (!current.completedAt && updated.completedAt) await syncCompletions(tx, video.trainingId, userId);
    return updated;
  });

  const completion = saved.completedAt
    ? await prisma.trainingCompletion.findUnique({
        where: { userId_trainingId: { userId, trainingId: video.trainingId } },
        select: { completedAt: true },
      })
    : null;
  return {
    progress: summarizeProgress(saved, video.durationSeconds),
    trainingCompletedAt: completion?.completedAt ?? null,
  };
}

// ---------------------------------------------------------------- Firma yetkilisi

/**
 * Bir çalışanın eğitim bazında ilerlemesi, video ayrıntısıyla. Çalışanın gördüğü eğitimlerin hepsi
 * listelenir; pasif, silinmiş veya firmadan ataması kaldırılmış eğitimler ise yalnızca çalışanın o
 * eğitimde kaydı varsa görünür (ör. tamamladığı eğitim için sertifika oluşturulabilsin diye).
 */
export async function employeeTrainingProgress(employeeId: string) {
  const [trainings, certificates] = await Promise.all([
    prisma.training.findMany({
      where: {
        OR: [
          visibleTraining(employeeId),
          { completions: { some: { userId: employeeId } } },
          { videos: { some: { progresses: { some: { userId: employeeId } } } } },
        ],
      },
      select: {
        ...trainingSelect,
        videos: videosWithProgress(employeeId),
        completions: { where: { userId: employeeId }, select: { completedAt: true } },
      },
      orderBy: trainingOrder,
    }),
    certificatesByTraining(employeeId),
  ]);
  return trainings.map(({ videos, completions, coverImageKey: _c, ...t }) => {
    const state = stateOf(videos, completions[0]?.completedAt ?? null);
    return {
      ...t,
      durationSeconds: state.durationSeconds,
      progress: state.progress,
      videos: state.videos.map(({ locked: _l, ...v }) => v),
      // Tamamlanmış ve null ise yetkili "Sertifika oluştur" butonunu görür
      certificate: certificates.get(t.id) ?? null,
    };
  });
}
