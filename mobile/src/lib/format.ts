import { getLocale, t } from "@/i18n";

const DATE: Intl.DateTimeFormatOptions = { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" };
const DATE_TIME: Intl.DateTimeFormatOptions = { ...DATE, hour: "2-digit", minute: "2-digit" };

/** Biçimlendiriciler dil başına bir kez oluşturulur. */
const cache = new Map<string, Intl.DateTimeFormat>();
function formatter(kind: "date" | "dateTime"): Intl.DateTimeFormat {
  const key = `${getLocale()}|${kind}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(getLocale(), kind === "date" ? DATE : DATE_TIME);
    cache.set(key, f);
  }
  return f;
}

/** "2026-12-09T09:00:00Z" → "09.12.2026" (İngilizcede "09/12/2026") */
export function formatDate(value: string | Date | null | undefined): string {
  return value ? formatter("date").format(new Date(value)) : "—";
}

/** "2026-12-09T09:00:00Z" → "09.12.2026 12:00" */
export function formatDateTime(value: string | Date | null | undefined): string {
  return value ? formatter("dateTime").format(new Date(value)) : "—";
}

/** 754 → "12 dk 34 sn", 3900 → "1 sa 5 dk", 45 → "45 sn" (İngilizcede "12 min 34 s") */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return m ? t("duration.hoursMinutes", { h, m }) : t("duration.hours", { h });
  if (m) return sec ? t("duration.minutesSeconds", { m, s: sec }) : t("duration.minutes", { m });
  return t("duration.seconds", { s: sec });
}

/** Oynatıcı için: 754 → "12:34", 3900 → "1:05:00" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
