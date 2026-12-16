import { describe, expect, it } from "vitest";
import { trainingState, type VideoWithProgress } from "../src/modules/trainings/state.js";

const done = { lastPositionSeconds: 100, maxVerifiedSeconds: 100, completedAt: new Date("2026-12-01T10:00:00Z") };
const half = { lastPositionSeconds: 50, maxVerifiedSeconds: 50, completedAt: null };
const video = (id: string, progress: VideoWithProgress["progress"] = null, durationSeconds = 100): VideoWithProgress => ({
  id, title: id, durationSeconds, position: 0, progress,
});

describe("Eğitim durumu", () => {
  it("başlanmamış eğitimde yalnızca ilk video açıktır", () => {
    const s = trainingState([video("a"), video("b"), video("c")], null);
    expect(s.videos.map((v) => v.locked)).toEqual([false, true, true]);
    expect(s.progress).toMatchObject({ status: "NOT_STARTED", percent: 0, videoCount: 3, completedVideoCount: 0, nextVideoId: "a" });
    expect(s.durationSeconds).toBe(300);
  });

  it("tamamlanmamış videodan sonrakiler kilitlidir; yüzde izlenen süreye göredir", () => {
    const s = trainingState([video("a", done), video("b", half), video("c")], null);
    expect(s.videos.map((v) => v.locked)).toEqual([false, false, true]);
    expect(s.progress).toMatchObject({ status: "IN_PROGRESS", percent: 50, completedVideoCount: 1, nextVideoId: "b" });
  });

  it("bütün videolar bitse de tamamlanma kaydı yoksa eğitim %99'da kalır (kayıt sunucuda yazılır)", () => {
    const s = trainingState([video("a", done), video("b", done)], null);
    expect(s.progress).toMatchObject({ status: "IN_PROGRESS", percent: 99, nextVideoId: null });
  });

  it("tamamlanmış eğitimde videolar kilitsizdir; sonradan eklenen video eğitimi geri almaz", () => {
    const at = new Date("2026-12-02T10:00:00Z");
    const s = trainingState([video("a", done), video("yeni")], at);
    expect(s.videos.map((v) => v.locked)).toEqual([false, false]);
    expect(s.progress).toMatchObject({ status: "COMPLETED", percent: 100, completedAt: at, completedVideoCount: 1, nextVideoId: null });
  });
});
