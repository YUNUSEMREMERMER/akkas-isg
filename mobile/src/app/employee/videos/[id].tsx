import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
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
import { colors, font, spacing } from "@/theme";

export default function TrainingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
      <Stack.Screen options={{ title: v.title }} />
      <TrainingPlayer
        key={v.id}
        videoId={v.id}
        streamUrl={v.streamUrl}
        durationSeconds={v.durationSeconds}
        initialProgress={v.progress}
        onProgress={onProgress}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {justCompleted ? (
          <Banner kind="success">
            Tebrikler, eğitimi tamamladınız! Yöneticiniz sertifikanızı oluşturduğunda Sertifikalarım ekranında görebilirsiniz.
          </Banner>
        ) : null}
        <Text style={styles.title}>{v.title}</Text>
        <Text style={styles.meta}>Süre: {formatDuration(v.durationSeconds)}</Text>
        {v.description ? <Text style={styles.description}>{v.description}</Text> : null}

        <View style={styles.progress}>
          <View style={styles.progressHead}>
            {progressBadge(p.status)}
            <Text style={styles.meta}>%{p.percent}</Text>
          </View>
          <ProgressBar percent={p.percent} color={p.status === "COMPLETED" ? colors.success : colors.primary} />
          {p.completedAt ? <Text style={styles.meta}>Tamamlanma: {formatDate(p.completedAt)}</Text> : null}
          <CertificateStatus progress={p} certificate={v.certificate} />
          {v.certificate ? (
            <Button
              title="Sertifikamı Gör"
              variant="secondary"
              onPress={() => router.push({ pathname: "/employee/certificates/[id]", params: { id: v.certificate!.id } })}
            />
          ) : null}
        </View>

        {p.status !== "COMPLETED" ? (
          <Text style={styles.help}>
            Eğitimin tamamlanmış sayılması için videonun en az %95'ini izlemelisiniz. İleri sarma kapalıdır; geri sarabilir,
            uygulamayı kapatıp daha sonra kaldığınız yerden devam edebilirsiniz.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: font.xl, fontWeight: "700", color: colors.primary },
  meta: { fontSize: font.sm, color: colors.textMuted },
  description: { fontSize: font.md, color: colors.text, lineHeight: 22 },
  progress: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  progressHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  help: { fontSize: font.sm, color: colors.textMuted, lineHeight: 19 },
});
