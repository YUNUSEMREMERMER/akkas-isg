import { advanceFrontier, clampSeek, resumePosition } from "@/lib/playback";

describe("ileri sarma engeli", () => {
  it("normal oynatmada sınır konumla birlikte ilerler", () => {
    let frontier = 0;
    let prev = 0;
    for (let t = 1; t <= 30; t++) {
      const r = advanceFrontier(frontier, prev, t);
      expect(r.seekTo).toBeUndefined();
      frontier = r.frontier;
      prev = t;
    }
    expect(frontier).toBe(30);
  });

  it("sınırın ötesine sıçrama geri alınır", () => {
    expect(advanceFrontier(30, 30, 200)).toEqual({ frontier: 30, seekTo: 30 });
  });

  it("geri sarma serbesttir, sınır değişmez; sınıra yetişince yeniden ilerler", () => {
    expect(advanceFrontier(30, 30, 5)).toEqual({ frontier: 30 });
    expect(advanceFrontier(30, 29, 31)).toEqual({ frontier: 31 });
  });

  it("geride izlerken sınırın çok ötesine atlanamaz", () => {
    expect(advanceFrontier(30, 10, 60)).toEqual({ frontier: 30, seekTo: 30 });
  });

  it("ilerleme çubuğunda yalnızca sınıra kadar gidilebilir", () => {
    expect(clampSeek(10, 30, 100)).toEqual({ time: 10, blocked: false });
    expect(clampSeek(80, 30, 100)).toEqual({ time: 30, blocked: true });
    expect(clampSeek(500, 100, 100)).toEqual({ time: 100, blocked: false });
  });

  it("kaldığı yerden başlar; tamamlanmış veya sonuna gelinmiş videoda baştan", () => {
    expect(resumePosition(42, 40, 100, false)).toBe(40);
    expect(resumePosition(42, 50, 100, false)).toBe(42);
    expect(resumePosition(99, 99, 100, false)).toBe(0);
    expect(resumePosition(60, 100, 100, true)).toBe(60);
  });
});
