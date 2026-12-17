import { Pressable, RefreshControl, ScrollView, Share, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { companyApi } from "@/api/company";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState } from "@/components/list";
import { Avatar, HeroCard, IconBox, PageHeader, TAB_BAR_SPACE, tapFeedback, type IconName } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

function StatCard({
  label,
  value,
  icon,
  tone = "neutral",
  highlight,
  onPress,
}: {
  label: string;
  value?: number;
  icon: IconName;
  tone?: "neutral" | "success" | "warning";
  highlight?: boolean;
  onPress?(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const ring = tone === "warning" ? colors.warning : colors.mint;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.stat,
        highlight && { borderColor: ring, borderWidth: 1.5 },
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}: ${value ?? t("manager.loadingValue")}`}
    >
      <IconBox name={icon} tone={tone} />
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
  const insets = useSafeAreaInsets();
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const pull = usePullRefresh(summary.refetch);
  const s = summary.data;
  const company = user?.company;
  const fullName = user ? `${user.firstName} ${user.lastName}` : "";

  async function shareCode() {
    if (!company) return;
    tapFeedback();
    await Share.share({ message: t("manager.shareMessage", { code: company.code }) });
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background, marginTop: insets.top }}
      contentContainerStyle={[styles.content, { paddingTop: spacing.lg, paddingBottom: TAB_BAR_SPACE + insets.bottom }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl {...pull} tintColor={colors.tint} />
      }
    >
      <PageHeader
        overline={t("roles.COMPANY_MANAGER")}
        title={t("manager.hello", { name: user?.firstName ?? "" })}
        right={<Avatar name={fullName} />}
      />

      {company ? (
        <HeroCard>
          <View style={styles.heroTop}>
            <View style={{ gap: 4, flexShrink: 1 }}>
              <Text style={styles.heroLabel}>{t("manager.companyCodeLabel")}</Text>
              <Text style={styles.code} selectable>
                {company.code}
              </Text>
            </View>
            <Text style={styles.companyChip} numberOfLines={1}>
              {company.name}
            </Text>
          </View>
          <Text style={styles.heroText}>{t("manager.companyCodeInfo")}</Text>
          <Pressable
            onPress={() => void shareCode()}
            accessibilityRole="button"
            style={({ pressed }) => [styles.glassButton, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="share-outline" size={18} color={colors.white} />
            <Text style={styles.glassText}>{t("manager.shareShort")}</Text>
          </Pressable>
        </HeroCard>
      ) : null}

      {summary.isError ? <ErrorState error={summary.error} onRetry={() => void summary.refetch()} /> : null}

      <View style={styles.grid}>
        <StatCard
          label={t("manager.pendingRegistrations")}
          value={s?.pending}
          icon="person-add-outline"
          tone="warning"
          highlight={!!s?.pending}
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "PENDING" } })}
        />
        <StatCard
          label={t("manager.awaitingCertificate")}
          value={s?.pendingCertificates}
          icon="ribbon-outline"
          tone="success"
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

      {s?.pendingCertificates ? (
        <Pressable
          onPress={() => router.push("/manager/certificates/pending")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.quick, pressed && { transform: [{ scale: 0.985 }] }]}
        >
          <IconBox name="checkmark-done" tone="primary" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.quickTitle}>{t("manager.quickIssue", { count: s.pendingCertificates })}</Text>
            <Text style={styles.quickSub}>{t("manager.quickIssueSub")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { paddingHorizontal: spacing.xl - 4, gap: spacing.lg + 2 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.md },
  heroLabel: { fontFamily: fonts.bold, fontSize: font.xs, letterSpacing: 1.2, color: colors.heroLabel },
  code: { fontFamily: fonts.extrabold, fontSize: font.display + 2, letterSpacing: 3, color: colors.white },
  companyChip: {
    maxWidth: 150,
    fontFamily: fonts.semibold,
    fontSize: font.xs,
    color: "rgba(255,255,255,0.85)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
  },
  heroText: { fontFamily: fonts.regular, fontSize: font.sm, lineHeight: 20, color: "rgba(255,255,255,0.8)" },
  glassButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  glassText: { fontFamily: fonts.bold, fontSize: font.sm + 1, color: colors.white },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: spacing.sm + 2,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
    ...shadow(colors, 1),
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: font.display - 4, color: colors.text, lineHeight: 32 },
  statLabel: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.textMuted },
  quick: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg - 2,
    backgroundColor: colors.surface,
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
    ...shadow(colors, 1),
  },
  quickTitle: { fontFamily: fonts.bold, fontSize: font.md - 1, color: colors.text },
  quickSub: { fontFamily: fonts.regular, fontSize: font.xs + 1, color: colors.textMuted },
}));
