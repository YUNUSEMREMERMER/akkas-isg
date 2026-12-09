const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "2026-12-09T09:00:00Z" → "09.12.2026" */
export function formatDate(value: string | Date | null | undefined): string {
  return value ? dateFormat.format(new Date(value)) : "—";
}

/** "2026-12-09T09:00:00Z" → "09.12.2026 12:00" */
export function formatDateTime(value: string | Date | null | undefined): string {
  return value ? dateTimeFormat.format(new Date(value)) : "—";
}

/** 754 → "12 dk 34 sn", 3900 → "1 sa 5 dk", 45 → "45 sn" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return m ? `${h} sa ${m} dk` : `${h} sa`;
  if (m) return sec ? `${m} dk ${sec} sn` : `${m} dk`;
  return `${sec} sn`;
}

/** Oynatıcı için: 754 → "12:34", 3900 → "1:05:00" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
