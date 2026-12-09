import type { Manager } from "@/api/admin";
import { Badge } from "@/components/list";

/** Yetkili durumu: pasif / ilk giriş bekleniyor / aktif */
export function managerBadge(m: Pick<Manager, "status" | "mustChangePassword">) {
  if (m.status === "PASSIVE") return <Badge label="Pasif" kind="muted" />;
  if (m.mustChangePassword) return <Badge label="İlk giriş bekleniyor" kind="warning" />;
  return <Badge label="Aktif" kind="success" />;
}
