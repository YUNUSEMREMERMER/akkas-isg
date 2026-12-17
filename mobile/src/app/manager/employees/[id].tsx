import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { companyApi, type EmployeeTrainingProgress } from "@/api/company";
import { ApiError } from "@/api/client";
import { employeeBadge, progressBadge } from "@/components/employeeBadge";
import { Badge, ErrorState, Loading } from "@/components/list";
import { ProgressBar } from "@/components/ProgressBar";
import { TemporaryPasswordCard } from "@/components/TemporaryPasswordCard";
import { Avatar, Banner, Button, Card, LinkText } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDateTime, formatDuration } from "@/lib/format";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

type Message = { kind: "success" | "error"; text: string };

export default function EmployeeDetailScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const [tempPassword, setTempPassword] = useState<string>();

  const query = useQuery({
    queryKey: ["company", "employee", id],
    queryFn: () => companyApi.employeeProgress(id),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["company"] });
  const onError = (err: unknown) =>
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : t("common.unexpectedError") });
  const done = (text: string) => {
    setMessage({ kind: "success", text });
    void refresh();
  };

  const approve = useMutation({ mutationFn: () => companyApi.approve(id), onSuccess: () => done(t("manager.registrationApproved")), onError });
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
      done(r.employee.status === "PASSIVE" ? t("manager.employeeDeactivated") : t("manager.employeeActivated"));
    },
    onError,
  });
  const reset = useMutation({
    mutationFn: () => companyApi.resetPassword(id),
    onSuccess: (r) => {
      setTempPassword(r.temporaryPassword);
      done(t("manager.passwordReset"));
    },
    onError,
  });
  const issue = useMutation({
    mutationFn: (trainingIds: string[]) =>
      companyApi.createCertificates(trainingIds.map((trainingId) => ({ employeeId: id, trainingId }))),
    onSuccess: (r) => done(t("manager.certificatesCreated", { count: r.certificates.length })),
    onError,
  });

  const pull = usePullRefresh(query.refetch);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const { employee: e, trainings } = query.data;
  const fullName = `${e.firstName} ${e.lastName}`;
  const awaiting = trainings.filter((v) => v.progress.status === "COMPLETED" && !v.certificate);
  const completed = trainings.filter((v) => v.progress.status === "COMPLETED").length;

  async function ask(opts: Parameters<typeof confirm>[0], run: () => void) {
    setMessage(undefined);
    if (await confirm(opts)) run();
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
    >
      <Stack.Screen options={{ title: fullName }} />
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
      {tempPassword ? <TemporaryPasswordCard username={e.username} password={tempPassword} /> : null}

      <Card>
        <View style={styles.identity}>
          <Avatar name={fullName} size={52} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.name}>{fullName}</Text>
            {employeeBadge(e.status)}
          </View>
        </View>
        <Text style={styles.meta}>{t("manager.usernameValue", { username: e.username })}</Text>
        <Text style={styles.meta}>{t("manager.registeredOn", { date: formatDate(e.createdAt) })}</Text>
        {e.lastLoginAt ? <Text style={styles.meta}>{t("manager.lastLoginValue", { date: formatDateTime(e.lastLoginAt) })}</Text> : null}
        {e.status === "PASSIVE" ? <Text style={styles.meta}>{t("manager.passivatedValue", { date: formatDate(e.passivatedAt) })}</Text> : null}
      </Card>

      {e.status === "PENDING" ? (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              title={t("common.reject")}
              variant="secondary"
              loading={reject.isPending}
              onPress={() =>
                void ask(
                  { title: t("manager.rejectTitle"), message: t("manager.rejectShortText"), confirmText: t("common.reject"), destructive: true },
                  () => reject.mutate(),
                )
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button title={t("common.approve")} loading={approve.isPending} onPress={() => approve.mutate()} />
          </View>
        </View>
      ) : null}

      {e.status !== "PENDING" ? (
        <>
          <View style={styles.sectionHead}>
            <Text style={styles.section}>{t("manager.trainings")}</Text>
            <Text style={styles.meta}>{t("manager.completedCount", { done: completed, total: trainings.length })}</Text>
          </View>
          {awaiting.length > 1 ? (
            <Button
              title={t("manager.issueAll", { count: awaiting.length })}
              loading={issue.isPending}
              onPress={() =>
                void ask(
                  {
                    title: t("manager.issueManyTitle"),
                    message: t("manager.issueManyText", { name: fullName, count: awaiting.length }),
                    confirmText: t("common.create"),
                  },
                  () => issue.mutate(awaiting.map((v) => v.id)),
                )
              }
            />
          ) : null}
          {trainings.length === 0 ? <Text style={styles.meta}>{t("manager.noTrainings")}</Text> : null}
          {trainings.map((v) => (
            <TrainingProgressCard
              key={v.id}
              training={v}
              issuing={issue.isPending && issue.variables?.includes(v.id)}
              onIssue={() =>
                void ask(
                  { title: t("manager.issueOneTitle"), message: `${fullName} — "${v.title}"`, confirmText: t("common.create") },
                  () => issue.mutate([v.id]),
                )
              }
            />
          ))}

          <Text style={[styles.section, { marginTop: spacing.md }]}>{t("manager.account")}</Text>
          {e.status === "ACTIVE" ? (
            <>
              <Button
                title={t("common.resetPassword")}
                variant="secondary"
                loading={reset.isPending}
                onPress={() =>
                  void ask(
                    { title: t("admin.resetConfirmTitle"), message: t("manager.resetText"), confirmText: t("common.reset") },
                    () => reset.mutate(),
                  )
                }
              />
              <Button
                title={t("common.deactivate")}
                variant="dangerSoft"
                loading={setStatus.isPending}
                onPress={() =>
                  void ask(
                    {
                      title: t("manager.deactivateTitle"),
                      message: t("manager.deactivateText"),
                      confirmText: t("common.deactivate"),
                      destructive: true,
                    },
                    () => setStatus.mutate("PASSIVE"),
                  )
                }
              />
            </>
          ) : (
            <Button title={t("common.activate")} loading={setStatus.isPending} onPress={() => setStatus.mutate("ACTIVE")} />
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function TrainingProgressCard({
  training: v,
  issuing,
  onIssue,
}: {
  training: EmployeeTrainingProgress;
  issuing?: boolean;
  onIssue(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const p = v.progress;
  return (
    <View style={styles.video}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <Text style={[styles.videoTitle, { flex: 1 }]}>{v.title}</Text>
        {v.status !== "ACTIVE" ? <Badge label={v.status === "ARCHIVED" ? t("status.removed") : t("common.passive")} kind="muted" /> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        {progressBadge(p.status)}
        <Text style={styles.meta}>
          {t("common.percent", { value: p.percent })} · {formatDuration(v.durationSeconds)}
        </Text>
      </View>
      <ProgressBar percent={p.percent} color={p.status === "COMPLETED" ? colors.success : colors.primary} />
      {p.completedAt ? <Text style={styles.meta}>{t("manager.completedOnValue", { date: formatDate(p.completedAt) })}</Text> : null}

      {v.videos.length > 1 ? (
        <Pressable
          onPress={() => setOpen((o) => !o)}
          style={styles.toggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Text style={styles.toggleText}>
            {t("common.videosDone", { done: p.completedVideoCount, total: p.videoCount })} · {open ? t("manager.hideVideos") : t("manager.showVideos")}
          </Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={colors.tint} />
        </Pressable>
      ) : null}
      {open
        ? v.videos.map((video, i) => (
            <View key={video.id} style={styles.videoLine}>
              <Ionicons
                name={video.progress.status === "COMPLETED" ? "checkmark-circle" : "ellipse-outline"}
                size={18}
                color={video.progress.status === "COMPLETED" ? colors.success : colors.textMuted}
              />
              <Text style={[styles.meta, { flex: 1, color: colors.text }]} numberOfLines={2}>
                {i + 1}. {video.title}
              </Text>
              <Text style={styles.meta}>
                {video.progress.status === "COMPLETED"
                  ? formatDuration(video.durationSeconds)
                  : t("common.percent", { value: video.progress.percent })}
              </Text>
            </View>
          ))
        : null}

      {v.certificate ? (
        <LinkText onPress={() => router.push({ pathname: "/manager/certificates/[id]", params: { id: v.certificate!.id } })}>
          {t("manager.viewCertificate", { number: v.certificate.certificateNumber })}
        </LinkText>
      ) : p.status === "COMPLETED" ? (
        <Button title={t("manager.createCertificate")} onPress={onIssue} loading={issuing} />
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.md + 2 },
  content: { padding: spacing.lg, gap: spacing.md },
  name: { fontSize: font.xl, fontFamily: fonts.extrabold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  row: { flexDirection: "row", gap: spacing.md },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: spacing.sm },
  section: { fontSize: font.lg, fontFamily: fonts.extrabold, color: colors.text },
  video: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  videoTitle: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingVertical: spacing.xs },
  toggleText: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.tint },
  videoLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
}));
