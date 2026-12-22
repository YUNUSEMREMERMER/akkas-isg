import { useMemo, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { Badge, SearchBar } from "@/components/list";
import { Banner, LinkText } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";

export interface AssignmentItem {
  id: string;
  title: string;
  subtitle?: string;
  /** Satırın yanında gösterilen kısa etiket (ör. "Pasif") */
  badge?: string;
  assigned: boolean;
}

/** Aramanın gösterileceği en az satır sayısı */
const SEARCH_FROM = 8;

/**
 * Firma–eğitim ataması listesi: her satırda aç/kapa düğmesi, "Tümünü seç / Tümünü kaldır".
 * Her değişiklik hemen kaydedilir (onChange atanmış kimliklerin tamamını alır).
 */
export function AssignmentList({
  title,
  hint,
  emptyText,
  noneAssignedText,
  items,
  saving,
  message,
  onChange,
}: {
  title: string;
  hint: string;
  /** Listede hiç satır yoksa */
  emptyText: string;
  /** Satır var ama hiçbiri atanmamışsa gösterilen uyarı */
  noneAssignedText: string;
  items: AssignmentItem[];
  saving: boolean;
  message?: { kind: "success" | "error"; text: string };
  onChange(assignedIds: string[]): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [search, setSearch] = useState("");

  const assigned = items.filter((i) => i.assigned).map((i) => i.id);
  const q = search.trim().toLocaleLowerCase("tr");
  const visible = useMemo(
    () => (q ? items.filter((i) => `${i.title} ${i.subtitle ?? ""}`.toLocaleLowerCase("tr").includes(q)) : items),
    [items, q],
  );
  const allAssigned = items.length > 0 && assigned.length === items.length;

  function toggle(id: string, on: boolean) {
    onChange(on ? [...assigned, id] : assigned.filter((a) => a !== id));
  }

  async function toggleAll() {
    if (allAssigned) {
      const ok = await confirm({ title: t("assign.removeAllTitle"), message: t("assign.removeAllText"), confirmText: t("common.remove"), destructive: true });
      if (ok) onChange([]);
    } else {
      onChange(items.map((i) => i.id));
    }
  }

  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <View style={styles.head}>
        <Text style={styles.section}>{title}</Text>
        <Text style={styles.meta}>{t("assign.count", { assigned: assigned.length, total: items.length })}</Text>
      </View>
      <Text style={styles.meta}>{hint}</Text>
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
      {items.length > 0 && assigned.length === 0 && !message ? <Banner kind="warning">{noneAssignedText}</Banner> : null}
      {items.length === 0 ? (
        <Text style={styles.meta}>{emptyText}</Text>
      ) : (
        <>
          {items.length >= SEARCH_FROM ? <SearchBar value={search} onChangeText={setSearch} placeholder={t("assign.search")} /> : null}
          {!saving ? (
            <LinkText onPress={() => void toggleAll()}>{allAssigned ? t("assign.removeAll") : t("assign.selectAll")}</LinkText>
          ) : null}
          <View style={[styles.card, saving && { opacity: 0.6 }]}>
            {visible.length === 0 ? <Text style={styles.meta}>{t("common.noResults")}</Text> : null}
            {visible.map((item, i) => (
              <View key={item.id} style={[styles.row, i > 0 && styles.divider]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.subtitle ? <Text style={styles.meta}>{item.subtitle}</Text> : null}
                </View>
                {item.badge ? <Badge label={item.badge} kind="muted" /> : null}
                <Switch
                  value={item.assigned}
                  disabled={saving}
                  onValueChange={(on) => toggle(item.id, on)}
                  trackColor={{ true: colors.success, false: colors.border }}
                  accessibilityLabel={t(item.assigned ? "assign.unassignA11y" : "assign.assignA11y", { title: item.title })}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: spacing.md },
  section: { fontSize: font.lg, fontFamily: fonts.extrabold, color: colors.text, flexShrink: 1 },
  meta: { fontSize: font.sm, color: colors.textMuted, fontFamily: fonts.regular },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  divider: { paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  title: { fontSize: font.md, color: colors.text, fontFamily: fonts.medium },
}));
