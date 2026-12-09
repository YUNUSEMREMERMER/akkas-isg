import type { UserStatus } from "@/api/types";
import type { ProgressStatus } from "@/api/company";
import { Badge } from "@/components/list";

export function employeeBadge(status: UserStatus) {
  if (status === "PENDING") return <Badge label="Onay bekliyor" kind="warning" />;
  if (status === "PASSIVE") return <Badge label="Pasif" kind="muted" />;
  return <Badge label="Aktif" kind="success" />;
}

export const PROGRESS_LABEL: Record<ProgressStatus, string> = {
  NOT_STARTED: "Başlamadı",
  IN_PROGRESS: "Devam ediyor",
  COMPLETED: "Tamamlandı",
};

export function progressBadge(status: ProgressStatus) {
  const kind = status === "COMPLETED" ? "success" : status === "IN_PROGRESS" ? "info" : "muted";
  return <Badge label={PROGRESS_LABEL[status]} kind={kind} />;
}
