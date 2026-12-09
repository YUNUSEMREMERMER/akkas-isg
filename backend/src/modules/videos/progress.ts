/**
 * İzleme ilerlemesinin sunucu tarafı doğrulaması (saf fonksiyonlar, veritabanından bağımsız).
 *
 * Mobil uygulama oynatma sırasında ~15 saniyede bir, ayrıca oynatma başlarken ve
 * duraklatılınca o anki konumu (positionSeconds) bildirir. Uygulamada ileri sarma kapalıdır,
 * ama sunucu istemciye güvenmez:
 *
 * - "Kaldığı yer" (lastPositionSeconds) her bildirimde kaydedilir; geri sarmak serbesttir.
 * - "Doğrulanmış izleme" (maxVerifiedSeconds) yalnızca gerçekte geçen süre kadar ilerleyebilir:
 *   iki bildirim arasında geçen süre × (1 + catchUpRatio). Küçük pay, ağ gecikmesinden doğan
 *   farkın sonraki bildirimlerde kapanmasını sağlar; süre geçmeden gönderilen bildirimler hiçbir
 *   şey kazandırmaz. İleri sarma veya sahte konum doğrulanmış izlemeyi artırmaz.
 * - İki bildirim arası maxGapSeconds'tan uzunsa (uygulama kapatıldı, uzun duraklatma, bağlantı
 *   koptu) aradaki süre izlenmiş sayılmaz; zincir yeniden başlar.
 * - Doğrulanmış izleme süresinin oranı eşiğe (varsayılan %95) ulaşınca video tamamlanır.
 *   Tamamlanmış video tekrar izlenebilir; tamamlanma durumu geri gitmez.
 */

export interface ProgressState {
  lastPositionSeconds: number;
  maxVerifiedSeconds: number;
  lastHeartbeatAt: Date | null;
  completedAt: Date | null;
}

export interface ProgressRules {
  completionThreshold: number;
  maxGapSeconds: number;
  /** Geçen süreye eklenen pay (0.1 = %10); gecikmeden kaynaklanan geride kalmayı kapatır. */
  catchUpRatio: number;
}

export type ProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

const round = (n: number) => Math.round(n * 1000) / 1000;

export function applyHeartbeat(
  state: ProgressState,
  positionSeconds: number,
  durationSeconds: number,
  now: Date,
  rules: ProgressRules,
): ProgressState {
  const position = Math.min(Math.max(positionSeconds, 0), durationSeconds);

  const gap = state.lastHeartbeatAt ? (now.getTime() - state.lastHeartbeatAt.getTime()) / 1000 : 0;
  const elapsed = gap > 0 && gap <= rules.maxGapSeconds ? gap : 0;

  // İlerleme yalnızca doğrulanmış sınırdan (veya onun gerisindeki son konumdan) gerçek süre kadar uzayabilir
  const base = Math.min(state.lastPositionSeconds, state.maxVerifiedSeconds);
  const reachable = base + elapsed * (1 + rules.catchUpRatio);
  const maxVerified = Math.min(Math.max(state.maxVerifiedSeconds, Math.min(position, reachable)), durationSeconds);

  const completedAt =
    state.completedAt ?? (maxVerified >= durationSeconds * rules.completionThreshold ? now : null);

  return {
    lastPositionSeconds: round(position),
    maxVerifiedSeconds: round(maxVerified),
    lastHeartbeatAt: now,
    completedAt,
  };
}

/** Uygulamada gösterilecek ilerleme özeti. */
export function summarizeProgress(
  progress: Pick<ProgressState, "lastPositionSeconds" | "maxVerifiedSeconds" | "completedAt"> | null,
  durationSeconds: number,
) {
  if (!progress) {
    return {
      status: "NOT_STARTED" as ProgressStatus,
      percent: 0,
      lastPositionSeconds: 0,
      maxVerifiedSeconds: 0,
      completedAt: null,
    };
  }
  const completed = progress.completedAt !== null;
  return {
    status: (completed ? "COMPLETED" : "IN_PROGRESS") as ProgressStatus,
    percent: completed ? 100 : Math.min(99, Math.floor((progress.maxVerifiedSeconds / durationSeconds) * 100)),
    lastPositionSeconds: progress.lastPositionSeconds,
    maxVerifiedSeconds: progress.maxVerifiedSeconds,
    completedAt: progress.completedAt,
  };
}
