import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { myApi, type MyTrainingVideo } from "@/api/my";
import { CertificateStatus } from "@/components/CertificateStatus";
import { progressBadge } from "@/components/employeeBadge";
import { ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { Banner, Button } from "@/components/ui";
import { VideoCover } from "@/components/VideoCover";
import { formatDate, formatDuration } from "@/lib/format";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

/** Eğitim detayı: ilerleme, sertifika durumu ve sırayla izlenecek videolar. */
export default function TrainingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const [lockedNotice, setLockedNotice] = useState(false);
  const query = useQuery({ queryKey: ["my", "training", id], queryFn: () => myApi.training(id) });

  const pull = usePullRefresh(query.refetch);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const { training: tr, videos } = query.data;
  const p = tr.progress;
  const openVideo = (videoId: string) => router.push({ pathname: "/employee/videos/[id]", params: { id: videoId } });

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
    >
      <Stack.Screen options={{ title: tr.title }} />
      <VideoCover id={tr.id} coverUrl={tr.coverUrl} style={styles.cover} iconSize={40} />

      <View style={{ gap: 6 }}>
        <Text style={styles.title}>{tr.title}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={15} color={colors.textMuted} />
          <Text style={styles.meta}>{formatDuration(tr.durationSeconds)}</Text>
          <Text style={styles.meta}>·</Text>
          <Ionicons name="film-outline" size={15} color={colors.textMuted} />
          <Text style={styles.meta}>{t("common.videoCount", { count: p.videoCount })}</Text>
        </View>
      </View>
      {tr.description ? <Text style={styles.description}>{tr.description}</Text> : null}

      <View style={styles.box}>
        <View style={styles.rowBetween}>
          {progressBadge(p.status)}
          <Text style={styles.meta}>
            {t("common.videosDone", { done: p.completedVideoCount, total: p.videoCount })} · {t("common.percent", { value: p.percent })}
          </Text>
        </View>
        <ProgressBar percent={p.percent} color={p.status === "COMPLETED" ? colors.success : colors.primary} />
        {p.completedAt ? <Text style={styles.meta}>{t("manager.completedOnValue", { date: formatDate(p.completedAt) })}</Text> : null}
        <CertificateStatus progress={p} certificate={tr.certificate} />
        {tr.certificate ? (
          <Button
            title={t("employee.viewMyCertificate")}
            variant="secondary"
            onPress={() => router.push({ pathname: "/employee/certificates/[id]", params: { id: tr.certificate!.id } })}
          />
        ) : null}
        {p.nextVideoId ? (
          <Button
            title={p.status === "NOT_STARTED" ? t("employee.startTraining") : t("employee.continueTraining")}
            icon="play"
            onPress={() => openVideo(p.nextVideoId!)}
          />
        ) : null}
      </View>

      <Text style={styles.section}>{t("employee.videos")}</Text>
      {lockedNotice ? <Banner kind="info">{t("employee.lockedNotice")}</Banner> : null}
      <View style={styles.box}>
        {videos.map((v, i) => (
          <VideoRow
            key={v.id}
            video={v}
            index={i}
            last={i === videos.length - 1}
            current={v.id === p.nextVideoId}
            onPress={() => (v.locked ? setLockedNotice(true) : openVideo(v.id))}
          />
        ))}
      </View>

      {p.status !== "COMPLETED" ? (
        <View style={styles.helpBox}>
          <Ionicons name="information-circle-outline" size={20} color={colors.tint} />
          <Text style={styles.help}>{t("employee.trainingHelp")}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function VideoRow({ video: v, index, last, current, onPress }: { video: MyTrainingVideo; index: number; last: boolean; current: boolean; onPress(): void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const done = v.progress.status === "COMPLETED";
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.videoRow, !last && styles.divider, pressed && !v.locked && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={v.locked ? t("employee.lockedA11y", { title: v.title }) : v.title}
      accessibilityState={{ disabled: v.locked }}
    >
      <View style={[styles.step, done && styles.stepDone, current && styles.stepCurrent, v.locked && styles.stepLocked]}>
        {done ? (
          <Ionicons name="checkmark" size={16} color={colors.white} />
        ) : v.locked ? (
          <Ionicons name="lock-closed" size={14} color={colors.textMuted} />
        ) : (
          <Text style={[styles.stepText, current && { color: colors.white }]}>{index + 1}</Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[styles.videoTitle, v.locked && { color: colors.textMuted }]} numberOfLines={2}>
          {v.title}
        </Text>
        <Text style={styles.meta}>
          {formatDuration(v.durationSeconds)}
          {v.locked
            ? ` · ${t("employee.locked")}`
            : v.progress.status === "IN_PROGRESS"
              ? ` · ${t("common.percent", { value: v.progress.percent })}`
              : ""}
        </Text>
      </View>
      {!v.locked ? <Ionicons name={done ? "refresh" : "play-circle"} size={done ? 20 : 26} color={colors.tint} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.xl - 4, gap: spacing.lg },
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.lg },
  title: { fontSize: font.xl + 2, fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.text },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  description: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22 },
  section: { fontFamily: fonts.extrabold, fontSize: font.lg + 1, color: colors.text, marginTop: spacing.xs },
  box: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    ...shadow(colors, 1),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  videoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.md },
  step: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.selectedBg,
  },
  stepDone: { backgroundColor: colors.success },
  stepCurrent: { backgroundColor: colors.primary },
  stepLocked: { backgroundColor: colors.mutedBg },
  stepText: { fontFamily: fonts.bold, fontSize: font.sm, color: colors.tint },
  videoTitle: { fontFamily: fonts.semibold, fontSize: font.md, color: colors.text, lineHeight: 20 },
  helpBox: {
    flexDirection: "row",
    gap: spacing.sm + 2,
    padding: spacing.lg,
    borderRadius: radius.md + 2,
    backgroundColor: colors.infoBg,
  },
  help: { flex: 1, fontFamily: fonts.medium, fontSize: font.sm, color: colors.text, lineHeight: 20 },
}));
