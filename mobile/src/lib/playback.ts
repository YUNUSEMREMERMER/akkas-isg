/**
 * Oynatıcıda ileri sarmayı engelleyen kural (saf fonksiyonlar; test edilebilir).
 *
 * "Sınır" (frontier), kullanıcının videoda kesintisiz izleyerek ulaştığı en ileri noktadır.
 * - Sınırın gerisine (geri sarma) her zaman gidilebilir.
 * - Oynatma kendi akışında ilerledikçe sınır da ilerler.
 * - Sınırın ötesine bir sıçrama olursa oynatıcı sınıra geri alınır.
 * Sunucu da aynı kuralı ayrıca uygular; bu kontrol kullanıcıya anında geri bildirim içindir.
 */

/** İki zaman güncellemesi arasında "kesintisiz oynatma" sayılan en büyük adım (saniye). */
export const MAX_CONTINUOUS_STEP = 3;

export interface FrontierResult {
  frontier: number;
  /** Doluysa oynatıcı bu konuma geri alınmalı (izin verilmeyen ileri sıçrama). */
  seekTo?: number;
}

export function advanceFrontier(frontier: number, previousTime: number, currentTime: number): FrontierResult {
  if (currentTime <= frontier) return { frontier };
  const continuous = currentTime - previousTime <= MAX_CONTINUOUS_STEP && previousTime <= frontier + MAX_CONTINUOUS_STEP;
  if (continuous) return { frontier: currentTime };
  return { frontier, seekTo: frontier };
}

/** Kullanıcının ilerleme çubuğunda dokunduğu nokta: yalnızca sınıra kadar gidilebilir. */
export function clampSeek(target: number, frontier: number, duration: number): { time: number; blocked: boolean } {
  const t = Math.max(0, Math.min(target, duration));
  return t > frontier + 1 ? { time: frontier, blocked: true } : { time: t, blocked: false };
}

/**
 * Açılışta başlanacak konum: tamamlanmamış eğitimde kaldığı yer (doğrulanmış sınırı aşmadan),
 * tamamlanmış veya sonuna gelinmiş eğitimde baştan.
 */
export function resumePosition(lastPosition: number, verified: number, duration: number, completed: boolean): number {
  const pos = completed ? lastPosition : Math.min(lastPosition, verified);
  return pos >= duration - 3 ? 0 : Math.max(0, pos);
}
