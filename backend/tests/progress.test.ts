import { describe, expect, it } from "vitest";
import { applyHeartbeat, summarizeProgress, type ProgressState } from "../src/modules/videos/progress.js";

const rules = { completionThreshold: 0.95, maxGapSeconds: 60, catchUpRatio: 0.1 };
const DURATION = 300;
const t0 = new Date("2026-12-09T10:00:00Z");
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000);
const empty: ProgressState = { lastPositionSeconds: 0, maxVerifiedSeconds: 0, lastHeartbeatAt: null, completedAt: null };

/** Gerçek zamanlı izlemeyi taklit eder: her `step` saniyede bir konum bildirir. */
function watch(from: ProgressState, start: number, end: number, startTime: number, step = 15) {
  let s = applyHeartbeat(from, start, DURATION, at(startTime), rules);
  for (let pos = start + step, t = startTime + step; pos <= end; pos += step, t += step) {
    s = applyHeartbeat(s, pos, DURATION, at(t), rules);
  }
  return s;
}

describe("İzleme doğrulaması", () => {
  it("normal izlemede doğrulanmış süre konumla birlikte ilerler ve %95'te tamamlanır", () => {
    const half = watch(empty, 0, 150, 0);
    expect(half.maxVerifiedSeconds).toBe(150);
    expect(half.completedAt).toBeNull();
    expect(summarizeProgress(half, DURATION)).toMatchObject({ status: "IN_PROGRESS", percent: 50 });

    const almost = watch(half, 150, 270, 150);
    expect(almost.completedAt).toBeNull(); // %90

    const done = applyHeartbeat(almost, 285, DURATION, at(285), rules); // %95
    expect(done.completedAt).toEqual(at(285));
    expect(summarizeProgress(done, DURATION)).toMatchObject({ status: "COMPLETED", percent: 100 });
  });

  it("ileri sarma doğrulanmış süreyi yalnızca geçen süre + tolerans kadar artırır", () => {
    const start = applyHeartbeat(empty, 0, DURATION, at(0), rules);
    const jumped = applyHeartbeat(start, 290, DURATION, at(15), rules);
    expect(jumped.lastPositionSeconds).toBe(290);
    expect(jumped.maxVerifiedSeconds).toBe(16.5); // 0 + 15 sn × 1,1
    expect(jumped.completedAt).toBeNull();

    // Atlanan noktadan devam etmek de kazandırmaz: ilerleme doğrulanmış sınırdan sayılır
    const keep = applyHeartbeat(jumped, 300, DURATION, at(30), rules);
    expect(keep.maxVerifiedSeconds).toBe(33);
    expect(keep.completedAt).toBeNull();
  });

  it("zaman geçmeden gönderilen sahte konumlar kabul edilmez", () => {
    let s = applyHeartbeat(empty, 0, DURATION, at(0), rules);
    for (let i = 1; i <= 50; i++) s = applyHeartbeat(s, i * 10, DURATION, at(0), rules);
    expect(s.maxVerifiedSeconds).toBe(0);
  });

  it("geri sarma serbesttir; doğrulanmış süre azalmaz, kaldığı yer güncellenir", () => {
    const s = watch(empty, 0, 120, 0);
    const back = applyHeartbeat(s, 30, DURATION, at(135), rules);
    expect(back.lastPositionSeconds).toBe(30);
    expect(back.maxVerifiedSeconds).toBe(120);

    // Geride izlerken sınır ilerlemez; sınıra yetişince yeniden ilerler
    const rewatch = watch(back, 30, 135, 135);
    expect(rewatch.maxVerifiedSeconds).toBe(135);
  });

  it("uzun aradan sonraki ilk bildirimde aradaki süre izlenmiş sayılmaz", () => {
    const s = watch(empty, 0, 60, 0);
    const later = applyHeartbeat(s, 600, DURATION, at(60 + 3600), rules);
    expect(later.maxVerifiedSeconds).toBe(60); // aradaki bir saat sayılmaz
    expect(later.lastPositionSeconds).toBe(DURATION); // video süresine kırpılır
  });

  it("tamamlanma geri gitmez; yüzde tamamlanmadan 100 görünmez", () => {
    const done = watch(empty, 0, 285, 0);
    expect(done.completedAt).not.toBeNull();
    const replay = applyHeartbeat(done, 10, DURATION, at(400), rules);
    expect(replay.completedAt).toEqual(done.completedAt);
    expect(summarizeProgress(replay, DURATION).percent).toBe(100);

    const s = { ...empty, maxVerifiedSeconds: 284.9 };
    expect(summarizeProgress(s, DURATION).percent).toBe(94);
    expect(summarizeProgress({ ...empty, maxVerifiedSeconds: 299 }, 1000000).percent).toBe(0);
    expect(summarizeProgress(null, DURATION)).toMatchObject({ status: "NOT_STARTED", percent: 0 });
  });

  it("ağ gecikmesiyle geride kalan doğrulama sonraki bildirimlerde kapanır", () => {
    // Bildirimler düzensiz ulaşıyor: 15 sn izlenmiş ama yalnızca 12 sn geçmiş görünüyor
    let s = applyHeartbeat(empty, 0, DURATION, at(0), rules);
    s = applyHeartbeat(s, 15, DURATION, at(12), rules);
    expect(s.maxVerifiedSeconds).toBeCloseTo(13.2);
    s = applyHeartbeat(s, 30, DURATION, at(30), rules);
    expect(s.maxVerifiedSeconds).toBe(30);
  });

  it("negatif konum sıfıra kırpılır", () => {
    const s = applyHeartbeat(empty, -50, DURATION, at(0), rules);
    expect(s.lastPositionSeconds).toBe(0);
  });
});
