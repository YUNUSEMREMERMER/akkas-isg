import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type AdminTrainingDetail, type AdminVideo, type PickedImage, type TrainingCompletion } from "@/api/admin";
import { absoluteUrl, ApiError } from "@/api/client";
import { Badge, ErrorState, Loading } from "@/components/list";
import { Banner, Button, LinkText, TextField } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDuration } from "@/lib/format";
import { prepareCoverImage } from "@/lib/image";
import { t as translate, useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";
import { TrainingCompaniesSummary } from "@/components/TrainingAssignments";

type Message = { kind: "success" | "error"; text: string };
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : translate("common.unexpectedError"));

export default function AdminTrainingDetailScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [titleError, setTitleError] = useState<string>();

  const query = useQuery({ queryKey: ["admin", "training", id], queryFn: () => adminApi.getTraining(id), staleTime: 0 });
  const video = query.data?.training;

  useEffect(() => {
    if (video) {
      setTitle(video.title);
      setDescription(video.description ?? "");
    }
  }, [video?.title, video?.description]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const onError = (err: unknown) => setMessage({ kind: "error", text: errorText(err) });

  const saveTitle = useMutation({
    mutationFn: (data: { title: string; description: string | null }) => adminApi.updateTraining(id, data),
    onSuccess: () => {
      setMessage({ kind: "success", text: t("admin.detailsUpdated") });
      void refresh();
    },
    onError: (err) => {
      if (err instanceof ApiError) setTitleError(err.fieldErrors.title);
      onError(err);
    },
  });

  const cover = useMutation({
    mutationFn: (image: PickedImage | null) => (image ? adminApi.uploadCover(id, image) : adminApi.removeCover(id)),
    onSuccess: (_r, image) => {
      setMessage({ kind: "success", text: image ? t("admin.coverUpdated") : t("admin.coverRemoved") });
      void refresh();
    },
    onError,
  });

  const status = useMutation({
    mutationFn: (active: boolean) => adminApi.setTrainingStatus(id, active ? "ACTIVE" : "PASSIVE"),
    onSuccess: () => void refresh(),
    onError,
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteTraining(id),
    onSuccess: () => {
      void refresh();
      router.back();
    },
    onError,
  });

  const pull = usePullRefresh(() =>
    Promise.all([query.refetch(), queryClient.invalidateQueries({ queryKey: ["admin", "training-companies", id] })]),
  );
  if (query.isPending) return <Loading />;
  if (query.isError || !video) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const detail = query.data;
  const active = video.status === "ACTIVE";

  async function pickCover() {
    setMessage(undefined);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    if (Platform.OS === "web") {
      cover.mutate({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, file: a.file });
      return;
    }
    try {
      const uri = await prepareCoverImage(a.uri, a.width);
      cover.mutate({ uri, mimeType: "image/jpeg", fileName: "kapak.jpg" });
    } catch {
      setMessage({ kind: "error", text: t("admin.imageFailed") });
    }
  }

  function onSaveTitle() {
    setMessage(undefined);
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setTitleError(t("validation.titleMin"));
      return;
    }
    setTitleError(undefined);
    saveTitle.mutate({ title: trimmed, description: description.trim() || null });
  }

  async function onDelete() {
    setMessage(undefined);
    const ok = await confirm({
      title: t("admin.deleteTrainingTitle"),
      message: t("admin.deleteTrainingText", { title: video!.title }),
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (ok) remove.mutate();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      {/* Silme, listeler uzadığında da erişilebilsin diye başlık çubuğunda */}
      <Stack.Screen
        options={{
          headerRight: () =>
            remove.isPending ? (
              <ActivityIndicator color={colors.danger} />
            ) : (
              <IconAction icon="trash-outline" color={colors.danger} label={t("admin.deleteTraining")} onPress={() => void onDelete()} />
            ),
        }}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
      >
        {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}

        <Pressable
          onPress={() => void pickCover()}
          disabled={cover.isPending}
          style={styles.coverWrap}
          accessibilityRole="button"
          accessibilityLabel={t("admin.changeCoverA11y")}
        >
          {video.coverUrl ? (
            <Image source={{ uri: absoluteUrl(video.coverUrl) }} style={styles.cover} />
          ) : (
            <View style={[styles.cover, styles.coverEmpty]}>
              <Ionicons name="image-outline" size={40} color="rgba(255,255,255,0.6)" />
            </View>
          )}
          <View style={styles.coverButton}>
            {cover.isPending ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Ionicons name="camera-outline" size={18} color={colors.white} />
                <Text style={styles.coverButtonText}>{video.coverUrl ? t("admin.changeCover") : t("admin.addCover")}</Text>
              </>
            )}
          </View>
        </Pressable>
        {video.coverUrl && !cover.isPending ? (
          <LinkText
            onPress={() =>
              void confirm({ title: t("admin.removeCoverTitle"), confirmText: t("common.remove"), destructive: true }).then(
                (ok) => ok && cover.mutate(null),
              )
            }
          >
            {t("admin.removeCover")}
          </LinkText>
        ) : null}

        <TextField
          label={t("admin.title")}
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            setTitleError(undefined);
          }}
          error={titleError}
          hint={t("admin.titleHint")}
          returnKeyType="next"
        />
        <TextField
          label={t("admin.description")}
          value={description}
          onChangeText={setDescription}
          multiline
        />
        {title.trim() !== video.title || description.trim() !== (video.description ?? "") ? (
          <Button title={t("admin.saveDetails")} onPress={onSaveTitle} loading={saveTitle.isPending} />
        ) : null}

        <View style={styles.statusRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.label}>{t("admin.status")}</Text>
            <Text style={styles.meta}>
              {active ? t("admin.visible") : t("admin.hidden")}
            </Text>
          </View>
          <Switch
            value={active}
            disabled={status.isPending}
            onValueChange={(v) => status.mutate(v)}
            trackColor={{ true: colors.success, false: colors.border }}
            accessibilityLabel={active ? t("admin.deactivateTraining") : t("admin.activateTraining")}
          />
        </View>
        <Videos trainingId={id} videos={detail.videos} onBusy={() => setMessage(undefined)} />

        <TrainingCompaniesSummary trainingId={id} />

        <Completions detail={detail} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Eğitimin videoları: sıra değiştirme, ad değiştirme ve eğitimden çıkarma. */
function Videos({ trainingId, videos, onBusy }: { trainingId: string; videos: AdminVideo[]; onBusy(): void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState("");
  // Sonuç mesajı bölümün içinde gösterilir (ekranın üstündeki mesaj, aşağı kaydırılmışken görünmez)
  const [message, setMessage] = useState<Message>();
  const onMessage = (m: Message | undefined) => {
    onBusy();
    setMessage(m);
  };
  const detailKey = ["admin", "training", trainingId];
  /** Sunucunun döndüğü videoları ekrana hemen yansıtır, sonra listeleri yeniler. */
  const showVideos = (next: AdminVideo[]) =>
    queryClient.setQueryData<AdminTrainingDetail>(detailKey, (old) => (old ? { ...old, videos: next } : old));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const onError = (err: unknown) => onMessage({ kind: "error", text: errorText(err) });
  const total = videos.reduce((sum, v) => sum + v.durationSeconds, 0);

  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi.reorderVideos(trainingId, ids),
    onSuccess: ({ videos: next }) => {
      showVideos(next);
      onMessage({ kind: "success", text: t("admin.orderUpdated") });
      void refresh();
    },
    onError,
  });
  const rename = useMutation({
    mutationFn: ({ videoId, title }: { videoId: string; title: string }) => adminApi.updateVideo(videoId, { title }),
    onSuccess: ({ video }) => {
      showVideos(videos.map((v) => (v.id === video.id ? video : v)));
      setEditing(undefined);
      onMessage({ kind: "success", text: t("admin.videoRenamed") });
      void refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (videoId: string) => adminApi.deleteVideo(videoId),
    onSuccess: (_data, videoId) => {
      showVideos(videos.filter((v) => v.id !== videoId));
      onMessage({ kind: "success", text: t("admin.videoRemoved") });
      void refresh();
    },
    onError,
  });
  const busy = reorder.isPending || rename.isPending || remove.isPending;

  function move(index: number, delta: number) {
    onMessage(undefined);
    const ids = videos.map((v) => v.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved!);
    reorder.mutate(ids);
  }

  function saveRename(videoId: string) {
    const title = draft.trim();
    if (title.length < 2) {
      onMessage({ kind: "error", text: t("validation.titleMin") });
      return;
    }
    rename.mutate({ videoId, title });
  }

  async function onRemove(v: AdminVideo) {
    onMessage(undefined);
    const ok = await confirm({
      title: t("admin.removeVideoTitle"),
      message: t("admin.removeVideoText", { title: v.title }),
      confirmText: t("common.remove"),
      destructive: true,
    });
    if (ok) remove.mutate(v.id);
  }

  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <View style={styles.sectionHead}>
        <Text style={styles.section}>{t("admin.videos", { count: videos.length })}</Text>
        <Text style={styles.meta}>{formatDuration(total)}</Text>
      </View>
      <Text style={styles.meta}>{t("admin.videosHint")}</Text>
      {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
      <View style={styles.companyCard}>
        {videos.map((v, i) =>
          editing === v.id ? (
            <View key={v.id} style={[{ gap: spacing.sm }, i > 0 && styles.videoDivider]}>
              <TextField label={t("admin.videoTitleLabel")} value={draft} onChangeText={setDraft} autoFocus returnKeyType="done" onSubmitEditing={() => saveRename(v.id)} />
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Button title={t("common.cancel")} variant="secondary" onPress={() => setEditing(undefined)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title={t("admin.save")} onPress={() => saveRename(v.id)} loading={rename.isPending} />
                </View>
              </View>
            </View>
          ) : (
            <View key={v.id} style={[styles.videoRow, i > 0 && styles.videoDivider, busy && { opacity: 0.6 }]}>
              <Text style={styles.videoIndex}>{i + 1}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.employeeName} numberOfLines={2}>
                  {v.title}
                </Text>
                <Text style={styles.meta}>{formatDuration(v.durationSeconds)}</Text>
              </View>
              <IconAction icon="chevron-up" label={t("admin.moveUpA11y", { title: v.title })} disabled={busy || i === 0} onPress={() => move(i, -1)} />
              <IconAction
                icon="chevron-down"
                label={t("admin.moveDownA11y", { title: v.title })}
                disabled={busy || i === videos.length - 1}
                onPress={() => move(i, 1)}
              />
              <IconAction
                icon="create-outline"
                label={t("admin.renameVideoA11y", { title: v.title })}
                disabled={busy}
                onPress={() => {
                  onMessage(undefined);
                  setDraft(v.title);
                  setEditing(v.id);
                }}
              />
              {videos.length > 1 ? (
                <IconAction
                  icon="trash-outline"
                  color={colors.danger}
                  label={t("admin.removeVideoA11y", { title: v.title })}
                  disabled={busy}
                  onPress={() => void onRemove(v)}
                />
              ) : null}
            </View>
          ),
        )}
      </View>
    </View>
  );
}

function IconAction({
  icon,
  label,
  onPress,
  disabled,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress(): void;
  disabled?: boolean;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={{ padding: 4, opacity: disabled ? 0.35 : 1 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Ionicons name={icon} size={20} color={color ?? colors.tint} />
    </Pressable>
  );
}

function Completions({ detail }: { detail: AdminTrainingDetail }) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
      <Text style={styles.section}>{t("admin.completions", { count: detail.totalCompleted })}</Text>
      {detail.companies.length === 0 ? <Text style={styles.meta}>{t("admin.noCompletions")}</Text> : null}
      {detail.companies.map(({ company, employees }) => (
        <CompanyCompletions key={company.id} company={company} employees={employees} />
      ))}
    </View>
  );
}

/** Firma kartı: dokununca açılır ve eğitimi tamamlayan çalışanları gösterir. */
function CompanyCompletions({ company, employees }: AdminTrainingDetail["companies"][number]) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.companyCard}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.companyHead, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${company.name}, ${t("admin.people", { count: employees.length })}`}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.companyName}>{company.name}</Text>
          <Text style={styles.meta}>{company.code}</Text>
        </View>
        <Badge label={t("admin.people", { count: employees.length })} kind="info" />
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.tint} />
      </Pressable>
      {open ? <EmployeeList employees={employees} /> : null}
    </View>
  );
}

/** Açılan firmada ilk birkaç çalışan; gerisi "Tümünü göster" ile (alttaki firmalar aşağı itilmesin) */
const EMPLOYEE_PREVIEW = 5;

function EmployeeList({ employees }: { employees: TrainingCompletion[] }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? employees : employees.slice(0, EMPLOYEE_PREVIEW);
  return (
    <>
      {shown.map((e) => (
        <EmployeeRow key={e.id} employee={e} />
      ))}
      {employees.length > EMPLOYEE_PREVIEW ? (
        <LinkText onPress={() => setAll((a) => !a)}>
          {all ? t("admin.showLess") : t("admin.showAll", { count: employees.length })}
        </LinkText>
      ) : null}
    </>
  );
}

function EmployeeRow({ employee: e }: { employee: TrainingCompletion }) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.employee}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.employeeName}>
          {e.firstName} {e.lastName}
          {e.status === "PASSIVE" ? <Text style={styles.meta}>{t("common.passiveSuffix")}</Text> : null}
        </Text>
        <Text style={styles.meta}>{t("admin.completedOn", { date: formatDate(e.completedAt) })}</Text>
      </View>
      {e.certificate ? <Badge label={e.certificate.certificateNumber} kind="success" /> : <Badge label={t("admin.certificatePending")} kind="warning" />}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.lg, gap: spacing.md },
  coverWrap: { borderRadius: radius.lg, overflow: "hidden" },
  cover: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.border },
  coverEmpty: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  coverButton: {
    position: "absolute",
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    minWidth: 44,
    minHeight: 36,
    justifyContent: "center",
  },
  coverButtonText: { color: colors.white, fontSize: font.sm, fontFamily: fonts.semibold },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  label: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  meta: { fontSize: font.sm, color: colors.textMuted, fontFamily: fonts.regular },
  section: { fontSize: font.lg, fontFamily: fonts.extrabold, color: colors.text },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  videoRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  videoDivider: { paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  videoIndex: { width: 22, textAlign: "center", fontFamily: fonts.bold, fontSize: font.sm, color: colors.tint },
  companyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  companyHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  companyName: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  employee: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  employeeName: { fontSize: font.md, color: colors.text, fontFamily: fonts.medium },
}));
