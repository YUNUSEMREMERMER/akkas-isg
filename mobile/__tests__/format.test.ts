import { formatClock, formatDate, formatDuration } from "@/lib/format";
import { nextPageParam } from "@/components/list";
import { setLang } from "@/i18n";

beforeEach(() => setLang("tr"));

describe("biçimlendirme", () => {
  it("süreyi okunur yazar", () => {
    expect(formatDuration(45)).toBe("45 sn");
    expect(formatDuration(754)).toBe("12 dk 34 sn");
    expect(formatDuration(600)).toBe("10 dk");
    expect(formatDuration(3900)).toBe("1 sa 5 dk");
    expect(formatClock(754)).toBe("12:34");
    expect(formatClock(3900)).toBe("1:05:00");
  });

  it("tarihi Türkiye saatine göre gösterir", () => {
    expect(formatDate("2026-12-08T22:30:00Z")).toBe("09.12.2026");
    expect(formatDate(null)).toBe("—");
  });

  it("İngilizcede süre ve tarih İngilizce biçimdedir", async () => {
    await setLang("en");
    expect(formatDuration(754)).toBe("12 min 34 s");
    expect(formatDuration(3900)).toBe("1 h 5 min");
    expect(formatDate("2026-12-08T22:30:00Z")).toBe("09/12/2026");
  });

  it("sonraki sayfayı hesaplar", () => {
    expect(nextPageParam({ items: [], total: 45, page: 1, pageSize: 20 })).toBe(2);
    expect(nextPageParam({ items: [], total: 40, page: 2, pageSize: 20 })).toBeUndefined();
  });
});
