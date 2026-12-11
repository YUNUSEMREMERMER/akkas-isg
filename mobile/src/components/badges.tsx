import type { Manager } from "@/api/admin";
import { Badge } from "@/components/list";
import { t } from "@/i18n";

/** Yetkili durumu: pasif / ilk giriş bekleniyor / aktif */
export function managerBadge(m: Pick<Manager, "status" | "mustChangePassword">) {
  if (m.status === "PASSIVE") return <Badge label={t("common.passive")} kind="muted" />;
  if (m.mustChangePassword) return <Badge label={t("status.firstLoginPending")} kind="warning" />;
  return <Badge label={t("common.active")} kind="success" />;
}
