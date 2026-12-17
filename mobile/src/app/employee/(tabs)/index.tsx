import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { myApi, type MyTraining } from "@/api/my";
import { useAuth } from "@/auth/AuthProvider";
import { progressBadge } from "@/components/employeeBadge";
import { EmptyState, ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { ProgressRing } from "@/components/ProgressRing";
import { Avatar, HeroCard, PageHeader, TAB_BAR_SPACE } from "@/components/ui";
import { VideoCover } from "@/components/VideoCover";
import { formatDuration } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

export default function TrainingsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const query = useQuery({ queryKey: ["my", "trainings"], queryFn: myApi.trainings });

  const pull = usePullRefresh(query.refetch);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const trainings = query.data.items;
  const done = trainings.filter((v) => v.progress.status === "COMPLETED").length;
  const ready = trainings.filter((v) => v.certificate).length;
  const fullName = user ? `${user.firstName} ${user.lastName}` : "";

  return (
    <FlatList
      style={{ backgroundColor: colors.background, marginTop: insets.top }}
      data={trainings}
      keyExtractor={(v) => v.id}
      contentContainerStyle={[styles.list, { paddingTop: spacing.lg, paddingBottom: TAB_BAR_SPACE + insets.bottom }]}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <PageHeader
            overline={user?.company?.name}
            title={t("manager.hello", { name: user?.firstName ?? "" })}
            right={<Avatar name={fullName} />}
          />
          {trainings.length ? (
            <HeroCard style={{ marginTop: spacing.xs }}>
              <View style={styles.heroRow}>
                <ProgressRing
                  value={done / trainings.length}
                  label={`${done}/${trainings.length}`}
                  color={colors.mint}
                  trackColor="rgba(255,255,255,0.15)"
                  labelColor={colors.white}
                  accessibilityLabel={t("employee.trainingsCompleted", { done, total: trainings.length })}
                />
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={styles.heroLabel}>{t("employee.progressLabel")}</Text>
                  <Text style={styles.heroTitle}>
                    {done === trainings.length
                      ? t("employee.allDone")
                      : t("employee.progressText", { done, left: trainings.length - done })}
                  </Text>
                  {ready ? <Text style={styles.heroSub}>{t("employee.certificatesReady", { count: ready })}</Text> : null}
                </View>
              </View>
            </HeroCard>
          ) : null}
          {trainings.length ? (
            <View style={styles.sectionRow}>
              <Text style={styles.section}>{t("employee.yourTrainings")}</Text>
              <Text style={styles.sectionMeta}>{t("employee.trainingCount", { count: trainings.length })}</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={({ item }) => <TrainingCard training={item} />}
      ListEmptyComponent={<EmptyState icon="videocam-outline" title={t("employee.noTrainings")} />}
    />
  );
}

function TrainingCard({ training: v }: { training: MyTraining }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const p = v.progress;
  const action =
    p.status === "COMPLETED" && v.certificate
      ? t("employee.certificateReadyLink")
      : t(p.status === "NOT_STARTED" ? "employee.start" : p.status === "IN_PROGRESS" ? "employee.resume" : "employee.rewatch");
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/employee/trainings/[id]", params: { id: v.id } })}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
      accessibilityRole="button"
      accessibilityLabel={`${v.title}, ${action}`}
    >
      <View>
        <VideoCover id={v.id} coverUrl={v.coverUrl} style={styles.cover} />
        {p.status === "COMPLETED" ? (
          <View style={styles.doneDot}>
            <Ionicons name="checkmark" size={13} color={colors.heroFrom} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {v.title}
        </Text>
        <View style={styles.metaRow}>
          {progressBadge(p.status)}
          <Text style={styles.meta}>
            {p.videoCount > 1 ? `${t("common.videosDone", { done: p.completedVideoCount, total: p.videoCount })} · ` : ""}
            {formatDuration(v.durationSeconds)}
          </Text>
        </View>
        {p.status === "IN_PROGRESS" ? (
          <ProgressBar percent={p.percent} />
        ) : (
          <Text style={styles.action}>{action} →</Text>
        )}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { paddingHorizontal: spacing.xl - 4, flexGrow: 1 },
  header: { gap: spacing.lg + 2, marginBottom: spacing.md },
  heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg + 2 },
  heroLabel: { fontFamily: fonts.bold, fontSize: font.xs, letterSpacing: 1.2, color: colors.heroLabel },
  heroTitle: { fontFamily: fonts.extrabold, fontSize: font.lg + 1, lineHeight: 24, color: colors.white },
  heroSub: { fontFamily: fonts.medium, fontSize: font.sm, color: "rgba(255,255,255,0.78)" },
  sectionRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: spacing.xs },
  section: { fontFamily: fonts.extrabold, fontSize: font.lg + 1, color: colors.text },
  sectionMeta: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.textMuted },
  card: {
    flexDirection: "row",
    gap: spacing.md + 2,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow(colors, 1),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  cover: { width: 96, height: 84, borderRadius: radius.md },
  doneDot: {
    position: "absolute",
    right: -6,
    top: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mint,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, gap: spacing.sm, justifyContent: "center" },
  title: { fontFamily: fonts.bold, fontSize: font.md, lineHeight: 20, color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: spacing.sm, rowGap: spacing.xs },
  meta: { fontFamily: fonts.semibold, fontSize: font.xs, color: colors.textMuted },
  action: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.tint },
}));
