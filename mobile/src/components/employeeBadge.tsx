import type { UserStatus } from "@/api/types";
import type { ProgressStatus } from "@/api/company";
import { Badge } from "@/components/list";
import { t, type TKey } from "@/i18n";

export function employeeBadge(status: UserStatus) {
  if (status === "PENDING") return <Badge label={t("status.pendingApproval")} kind="warning" />;
  if (status === "PASSIVE") return <Badge label={t("common.passive")} kind="muted" />;
  return <Badge label={t("common.active")} kind="success" />;
}

const PROGRESS_LABEL: Record<ProgressStatus, TKey> = {
  NOT_STARTED: "status.notStarted",
  IN_PROGRESS: "status.inProgress",
  COMPLETED: "status.completed",
};

export function progressBadge(status: ProgressStatus) {
  const kind = status === "COMPLETED" ? "success" : status === "IN_PROGRESS" ? "info" : "muted";
  return <Badge label={t(PROGRESS_LABEL[status])} kind={kind} />;
}
