/**
 * Bir çalışanın bir eğitimdeki durumu (saf fonksiyonlar, veritabanından bağımsız).
 *
 * - Eğitimin videoları sırayla izlenir: bir video, kendinden önceki videoların hepsi tamamlanınca açılır.
 * - Eğitim, o an eğitimde bulunan videoların hepsi tamamlanınca tamamlanır. Tamamlanma ayrı kaydedilir
 *   (training_completions) ve geri alınmaz: eğitime sonradan video eklense de eğitim tamamlanmış kalır,
 *   çalışan videoları sırasız ve serbestçe izleyebilir.
 */
import { summarizeProgress, type ProgressStatus } from "../videos/progress.js";

export interface VideoWithProgress {
  id: string;
  title: string;
  durationSeconds: number;
  position: number;
  progress: { lastPositionSeconds: number; maxVerifiedSeconds: number; completedAt: Date | null } | null;
}

/** Eğitim içindeki sıra: önce position, eşitse eklenme sırası. Çağıran, videoları bu sırayla vermelidir. */
export const videoOrder = [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;

export function trainingState(videos: VideoWithProgress[], completedAt: Date | null) {
  const completed = completedAt !== null;
  let blocked = false;
  let watched = 0;
  const items = videos.map((v) => {
    const progress = summarizeProgress(v.progress, v.durationSeconds);
    const locked = !completed && blocked;
    if (progress.status !== "COMPLETED") blocked = true;
    watched += progress.status === "COMPLETED" ? v.durationSeconds : Math.min(progress.maxVerifiedSeconds, v.durationSeconds);
    return { id: v.id, title: v.title, durationSeconds: v.durationSeconds, position: v.position, progress, locked };
  });

  const durationSeconds = videos.reduce((sum, v) => sum + v.durationSeconds, 0);
  const completedVideoCount = items.filter((v) => v.progress.status === "COMPLETED").length;
  const started = items.some((v) => v.progress.status !== "NOT_STARTED");
  const status: ProgressStatus = completed ? "COMPLETED" : started ? "IN_PROGRESS" : "NOT_STARTED";
  const percent = completed ? 100 : durationSeconds > 0 ? Math.min(99, Math.floor((watched / durationSeconds) * 100)) : 0;
  // Sıradaki video: tamamlanmamış ilk açık video (eğitim bittiyse yok)
  const next = completed ? undefined : items.find((v) => !v.locked && v.progress.status !== "COMPLETED");

  return {
    progress: {
      status,
      percent,
      videoCount: items.length,
      completedVideoCount,
      completedAt,
      nextVideoId: next?.id ?? null,
    },
    durationSeconds,
    videos: items,
  };
}
