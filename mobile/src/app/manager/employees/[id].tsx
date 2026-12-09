import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { companyApi, type EmployeeVideoProgress } from "@/api/company";
import { ApiError } from "@/api/client";
import { employeeBadge, progressBadge } from "@/components/employeeBadge";
import { Badge, ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Banner, Button, Card, LinkText } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDateTime, formatDuration } from "@/lib/format";
import { colors, font, radius, spacing } from "@/theme";

type Message = { kind: "success" | "error"; text: string };

export default function EmployeeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const [tempPassword, setTempPassword] = useState<string>();

  const query = useQuery({
    queryKey: ["company", "employee", id],
    queryFn: () => companyApi.employeeProgress(id),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["company"] });
  const onError = (err: unknown) =>
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : "Beklenmeyen bir hata oluştu." });
  const done = (text: string) => {
    setMessage({ kind: "success", text });
    void refresh();
  };

  const approve = useMutation({ mutationFn: () => companyApi.approve(id), onSuccess: () => done("Kayıt onaylandı."), onError });
  const reject = useMutation({
    mutationFn: () => companyApi.reject(id),
    onSuccess: () => {
      void refresh();
      router.back();
    },
    onError,
  });
  const setStatus = useMutation({
    mutationFn: (s: "ACTIVE" | "PASSIVE") => companyApi.setStatus(id, s),
    onSuccess: (r) => {
      setTempPassword(undefined);
      done(r.employee.status === "PASSIVE" ? "Çalışan pasife alındı." : "Çalışan yeniden aktifleştirildi.");
    },
    onError,
  });
  const reset = useMutation({
    mutationFn: () => companyApi.resetPassword(id),
    onSuccess: (r) => {
      setTempPassword(r.temporaryPassword);
      done("Şifre sıfırlandı. Çalışanın açık oturumları kapatıldı.");
    },
    onError,
  });
  const issue = useMutation({
    mutationFn: (videoIds: string[]) => companyApi.createCertificates(videoIds.map((videoId) => ({ employeeId: id, videoId }))),
    onSuccess: (r) => done(r.certificates.length === 1 ? "Sertifika oluşturuldu." : `${r.certificates.length} sertifika oluşturuldu.`),
    onError,
  });

  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const { employee: e, videos } = query.data;
  const fullName = `${e.firstName} ${e.lastName}`;
  const awaiting = videos.filter((v) => v.progress.status === "COMPLETED" && !v.certificate);
  const completed = videos.filter((v) => v.progress.status === "COMPLETED").length;

  async function ask(opts: Parameters<typeof confirm>[0], run: () => void) {
    setMessage(undefined);
    if (await confirm(opts)) run();
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} />}
    >
      <Stack.Screen options={{ title: fullName }} />
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
      {tempPassword ? <TemporaryPasswordCard username={e.username} password={tempPassword} /> : null}

      <Card>
        <Text style={styles.name}>{fullName}</Text>
        {employeeBadge(e.status)}
        <Text style={styles.meta}>Kullanıcı adı: {e.username}</Text>
        <Text style={styles.meta}>Kayıt: {formatDate(e.createdAt)}</Text>
        {e.lastLoginAt ? <Text style={styles.meta}>Son giriş: {formatDateTime(e.lastLoginAt)}</Text> : null}
        {e.status === "PASSIVE" ? <Text style={styles.meta}>Pasife alınma: {formatDate(e.passivatedAt)}</Text> : null}
      </Card>

      {e.status === "PENDING" ? (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              title="Reddet"
              variant="secondary"
              loading={reject.isPending}
              onPress={() =>
                void ask(
                  { title: "Kayıt reddedilsin mi?", message: "Kayıt silinir; kişi isterse yeniden kayıt olabilir.", confirmText: "Reddet", destructive: true },
                  () => reject.mutate(),
                )
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Onayla" loading={approve.isPending} onPress={() => approve.mutate()} />
          </View>
        </View>
      ) : null}

      {e.status !== "PENDING" ? (
        <>
          <View style={styles.sectionHead}>
            <Text style={styles.section}>Eğitimler</Text>
            <Text style={styles.meta}>
              {completed}/{videos.length} tamamlandı
            </Text>
          </View>
          {awaiting.length > 1 ? (
            <Button
              title={`Tamamlanan ${awaiting.length} eğitim için sertifika oluştur`}
              loading={issue.isPending}
              onPress={() =>
                void ask(
                  { title: "Sertifikalar oluşturulsun mu?", message: `${fullName} için ${awaiting.length} sertifika oluşturulacak.`, confirmText: "Oluştur" },
                  () => issue.mutate(awaiting.map((v) => v.id)),
                )
              }
            />
          ) : null}
          {videos.length === 0 ? <Text style={styles.meta}>Henüz yayında eğitim yok.</Text> : null}
          {videos.map((v) => (
            <VideoProgressCard
              key={v.id}
              video={v}
              issuing={issue.isPending && issue.variables?.includes(v.id)}
              onIssue={() =>
                void ask(
                  { title: "Sertifika oluşturulsun mu?", message: `${fullName} — "${v.title}"`, confirmText: "Oluştur" },
                  () => issue.mutate([v.id]),
                )
              }
            />
          ))}

          <Text style={[styles.section, { marginTop: spacing.md }]}>Hesap</Text>
          {e.status === "ACTIVE" ? (
            <>
              <Button
                title="Şifreyi Sıfırla"
                variant="secondary"
                loading={reset.isPending}
                onPress={() =>
                  void ask(
                    { title: "Şifre sıfırlansın mı?", message: "Yeni bir geçici şifre oluşturulur ve çalışanın açık oturumları kapanır.", confirmText: "Sıfırla" },
                    () => reset.mutate(),
                  )
                }
              />
              <Button
                title="Pasife Al"
                variant="danger"
                loading={setStatus.isPending}
                onPress={() =>
                  void ask(
                    {
                      title: "Çalışan pasife alınsın mı?",
                      message: "İşten ayrılan çalışanlar için kullanılır. Çalışan giriş yapamaz; eğitim kayıtları ve sertifikaları korunur.",
                      confirmText: "Pasife Al",
                      destructive: true,
                    },
                    () => setStatus.mutate("PASSIVE"),
                  )
                }
              />
            </>
          ) : (
            <Button title="Aktifleştir" loading={setStatus.isPending} onPress={() => setStatus.mutate("ACTIVE")} />
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function VideoProgressCard({ video: v, issuing, onIssue }: { video: EmployeeVideoProgress; issuing?: boolean; onIssue(): void }) {
  const p = v.progress;
  return (
    <View style={styles.video}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <Text style={[styles.videoTitle, { flex: 1 }]}>{v.title}</Text>
        {v.status !== "ACTIVE" ? <Badge label={v.status === "ARCHIVED" ? "Kaldırıldı" : "Pasif"} kind="muted" /> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        {progressBadge(p.status)}
        <Text style={styles.meta}>
          %{p.percent} · {formatDuration(v.durationSeconds)}
        </Text>
      </View>
      <ProgressBar percent={p.percent} color={p.status === "COMPLETED" ? colors.success : colors.primary} />
      {p.completedAt ? <Text style={styles.meta}>Tamamlanma: {formatDate(p.completedAt)}</Text> : null}
      {v.certificate ? (
        <LinkText onPress={() => router.push({ pathname: "/manager/certificates/[id]", params: { id: v.certificate!.id } })}>
          Sertifikayı gör ({v.certificate.certificateNumber})
        </LinkText>
      ) : p.status === "COMPLETED" ? (
        <Button title="Sertifika Oluştur" onPress={onIssue} loading={issuing} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  name: { fontSize: font.xl, fontWeight: "700", color: colors.primary },
  meta: { fontSize: font.sm, color: colors.textMuted },
  row: { flexDirection: "row", gap: spacing.md },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: spacing.sm },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.primary },
  video: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  videoTitle: { fontSize: font.md, fontWeight: "600", color: colors.text },
});
