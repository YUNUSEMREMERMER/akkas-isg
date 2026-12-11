import { FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { myApi, type MyVideo } from "@/api/my";
import { absoluteUrl } from "@/api/client";
import { CertificateStatus } from "@/components/CertificateStatus";
import { progressBadge } from "@/components/employeeBadge";
import { EmptyState, ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { formatDuration } from "@/lib/format";
import { useI18n } from "@/i18n";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

export default function TrainingsScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["my", "videos"], queryFn: myApi.videos });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const videos = query.data.items;
  const done = videos.filter((v) => v.progress.status === "COMPLETED").length;

  return (
    <FlatList
      data={videos}
      keyExtractor={(v) => v.id}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.tint} />}
      ListHeaderComponent={
        videos.length ? (
          <View style={styles.summary}>
            <Text style={styles.summaryText}>{t("employee.trainingsCompleted", { done, total: videos.length })}</Text>
            <ProgressBar percent={(done / videos.length) * 100} color={colors.success} />
          </View>
        ) : undefined
      }
      renderItem={({ item }) => <TrainingCard video={item} />}
      ListEmptyComponent={<EmptyState icon="videocam-outline" title={t("employee.noTrainings")} />}
    />
  );
}

function TrainingCard({ video: v }: { video: MyVideo }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const p = v.progress;
  const action = t(p.status === "NOT_STARTED" ? "employee.start" : p.status === "IN_PROGRESS" ? "employee.resume" : "employee.rewatch");
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/employee/videos/[id]", params: { id: v.id } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={`${v.title}, ${action}`}
    >
      <View style={styles.coverWrap}>
        {v.coverUrl ? (
          <Image source={{ uri: absoluteUrl(v.coverUrl) }} style={styles.cover} />
        ) : (
          <View style={[styles.cover, styles.coverPlaceholder]} />
        )}
        <View style={styles.playBadge}>
          <Ionicons name={p.status === "COMPLETED" ? "refresh" : "play"} size={22} color={colors.white} />
        </View>
        <Text style={styles.duration}>{formatDuration(v.durationSeconds)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{v.title}</Text>
        {v.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {v.description}
          </Text>
        ) : null}
        <View style={styles.statusRow}>
          {progressBadge(p.status)}
          {p.status === "IN_PROGRESS" ? <Text style={styles.percent}>{t("common.percent", { value: p.percent })}</Text> : null}
        </View>
        {p.status === "IN_PROGRESS" ? <ProgressBar percent={p.percent} /> : null}
        <CertificateStatus progress={p} certificate={v.certificate} />
        <Text style={styles.action}>{action} ›</Text>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { padding: spacing.lg, flexGrow: 1 },
  summary: { gap: spacing.sm, marginBottom: spacing.lg },
  summaryText: { fontSize: font.md, fontWeight: "600", color: colors.tint },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  coverWrap: { aspectRatio: 16 / 9, backgroundColor: colors.primary },
  cover: { width: "100%", height: "100%" },
  coverPlaceholder: { backgroundColor: colors.primary },
  playBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -26,
    marginLeft: -26,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  duration: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: "rgba(0,0,0,0.6)",
    color: colors.white,
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
  },
  body: { padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: font.lg, fontWeight: "700", color: colors.text },
  description: { fontSize: font.sm, color: colors.textMuted },
  statusRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  percent: { fontSize: font.sm, color: colors.textMuted, fontWeight: "600" },
  action: { fontSize: font.md, color: colors.tint, fontWeight: "600" },
}));
