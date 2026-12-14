import { useCallback, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Progress } from "@/api/company";
import { myApi } from "@/api/my";
import { CertificateStatus } from "@/components/CertificateStatus";
import { progressBadge } from "@/components/employeeBadge";
import { ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { TrainingPlayer } from "@/components/TrainingPlayer";
import { Banner, Button } from "@/components/ui";
import { formatDate, formatDuration } from "@/lib/format";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

export default function TrainingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  // İzleme bağlantısı süreli olduğu için ekran her açıldığında yenisi alınır
  const query = useQuery({ queryKey: ["my", "video", id], queryFn: () => myApi.video(id), staleTime: 0, gcTime: 0 });
  const [progress, setProgress] = useState<Progress>();
  const [justCompleted, setJustCompleted] = useState(false);

  const onProgress = useCallback(
    (p: Progress) => {
      setProgress((prev) => {
        if (p.status === "COMPLETED" && prev?.status !== "COMPLETED" && query.data?.video.progress.status !== "COMPLETED") {
          setJustCompleted(true);
        }
        return p;
      });
      // Yalnızca eğitim listesi yenilenir; oynatıcının bağlantısı değişmesin diye detay yenilenmez
      void queryClient.invalidateQueries({ queryKey: ["my", "videos"], exact: true });
    },
    [queryClient, query.data],
  );

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const v = query.data.video;
  const p = progress ?? v.progress;

  return (
    <View style={{ flex: 1 }}>
      <TrainingPlayer
        key={v.id}
        videoId={v.id}
        streamUrl={v.streamUrl}
        durationSeconds={v.durationSeconds}
        initialProgress={v.progress}
        onProgress={onProgress}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]} showsVerticalScrollIndicator={false}>
        {justCompleted ? (
          <Banner kind="success">{t("employee.congrats")}</Banner>
        ) : null}
        <View style={{ gap: 6 }}>
          <Text style={styles.title}>{v.title}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={15} color={colors.textMuted} />
            <Text style={styles.meta}>{formatDuration(v.durationSeconds)}</Text>
          </View>
        </View>
        {v.description ? <Text style={styles.description}>{v.description}</Text> : null}

        <View style={styles.progress}>
          <View style={styles.progressHead}>
            {progressBadge(p.status)}
            <Text style={styles.meta}>{t("common.percent", { value: p.percent })}</Text>
          </View>
          <ProgressBar percent={p.percent} color={p.status === "COMPLETED" ? colors.success : colors.primary} />
          {p.completedAt ? <Text style={styles.meta}>{t("manager.completedOnValue", { date: formatDate(p.completedAt) })}</Text> : null}
          <CertificateStatus progress={p} certificate={v.certificate} />
          {v.certificate ? (
            <Button
              title={t("employee.viewMyCertificate")}
              variant="secondary"
              onPress={() => router.push({ pathname: "/employee/certificates/[id]", params: { id: v.certificate!.id } })}
            />
          ) : null}
        </View>

        {p.status !== "COMPLETED" ? (
          <View style={styles.helpBox}>
            <Ionicons name="information-circle-outline" size={20} color={colors.tint} />
            <Text style={styles.help}>{t("employee.watchHelp")}</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.xl - 4, gap: spacing.lg, paddingBottom: spacing.xxl },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { fontSize: font.xl + 2, fontFamily: fonts.extrabold, letterSpacing: -0.3, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  description: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 22 },
  progress: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    ...shadow(colors, 1),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  helpBox: {
    flexDirection: "row",
    gap: spacing.sm + 2,
    padding: spacing.lg,
    borderRadius: radius.md + 2,
    backgroundColor: colors.infoBg,
  },
  progressHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  help: { flex: 1, fontFamily: fonts.medium, fontSize: font.sm, color: colors.text, lineHeight: 20 },
}));
