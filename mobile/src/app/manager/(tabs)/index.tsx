import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState } from "@/components/list";
import { Button, Card } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

function StatCard({
  label,
  value,
  icon,
  highlight,
  onPress,
}: {
  label: string;
  value?: number;
  icon: keyof typeof Ionicons.glyphMap;
  highlight?: boolean;
  onPress?(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.stat, highlight && styles.statHighlight, pressed && { opacity: 0.85 }]}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}: ${value ?? t("manager.loadingValue")}`}
    >
      <Ionicons name={icon} size={22} color={highlight ? colors.accent : colors.tint} />
      <Text style={styles.statValue}>{value ?? "–"}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

export default function ManagerHome() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { user } = useAuth();
  const { t } = useI18n();
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const s = summary.data;
  const company = user?.company;

  async function shareCode() {
    if (!company) return;
    await Share.share({
      message: t("manager.shareMessage", { code: company.code }),
    });
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={summary.isRefetching} onRefresh={() => void summary.refetch()} tintColor={colors.tint} />
      }
    >
      <View>
        <Text style={styles.hello}>{t("manager.hello", { name: user?.firstName ?? "" })}</Text>
        <Text style={styles.company}>{company?.name}</Text>
      </View>

      {summary.isError ? <ErrorState error={summary.error} onRetry={() => void summary.refetch()} /> : null}

      <View style={styles.grid}>
        <StatCard
          label={t("manager.pendingRegistrations")}
          value={s?.pending}
          icon="person-add-outline"
          highlight={!!s?.pending}
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "PENDING" } })}
        />
        <StatCard
          label={t("manager.awaitingCertificate")}
          value={s?.pendingCertificates}
          icon="ribbon-outline"
          highlight={!!s?.pendingCertificates}
          onPress={() => router.push("/manager/certificates/pending")}
        />
        <StatCard
          label={t("manager.activeEmployees")}
          value={s?.active}
          icon="people-outline"
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "ACTIVE" } })}
        />
        <StatCard
          label={t("manager.passiveEmployees")}
          value={s?.passive}
          icon="person-remove-outline"
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "PASSIVE" } })}
        />
      </View>

      {company ? (
        <Card>
          <Text style={styles.cardTitle}>{t("common.companyCode")}</Text>
          <Text style={styles.code} selectable>
            {company.code}
          </Text>
          <Text style={styles.note}>{t("manager.companyCodeInfo")}</Text>
          <Button title={t("manager.shareCode")} variant="secondary" onPress={() => void shareCode()} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.lg, gap: spacing.lg },
  hello: { fontSize: font.xl, fontWeight: "700", color: colors.tint },
  company: { fontSize: font.md, color: colors.textMuted, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statHighlight: { borderColor: colors.accent, borderWidth: 1.5 },
  statValue: { fontSize: 28, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: font.sm, color: colors.textMuted },
  cardTitle: { fontSize: font.sm, color: colors.textMuted },
  code: { fontSize: 26, fontWeight: "800", color: colors.tint, letterSpacing: 2 },
  note: { fontSize: font.sm, color: colors.textMuted, lineHeight: 19 },
}));
