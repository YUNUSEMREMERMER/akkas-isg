import { useEffect, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type AdminVideoDetail, type PickedImage, type VideoCompletion } from "@/api/admin";
import { absoluteUrl, ApiError } from "@/api/client";
import { Badge, ErrorState, Loading } from "@/components/list";
import { Banner, Button, LinkText, TextField } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate, formatDuration } from "@/lib/format";
import { prepareCoverImage } from "@/lib/image";
import { t as translate, useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";

type Message = { kind: "success" | "error"; text: string };
const errorText = (err: unknown) => (err instanceof ApiError ? err.message : translate("common.unexpectedError"));

export default function AdminVideoDetailScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message>();
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string>();

  const query = useQuery({ queryKey: ["admin", "video", id], queryFn: () => adminApi.getVideo(id), staleTime: 0 });
  const video = query.data?.video;

  useEffect(() => {
    if (video) setTitle(video.title);
  }, [video?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const onError = (err: unknown) => setMessage({ kind: "error", text: errorText(err) });

  const saveTitle = useMutation({
    mutationFn: (newTitle: string) => adminApi.updateVideo(id, { title: newTitle }),
    onSuccess: () => {
      setMessage({ kind: "success", text: t("admin.titleUpdated") });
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
    mutationFn: (active: boolean) => adminApi.setVideoStatus(id, active ? "ACTIVE" : "PASSIVE"),
    onSuccess: () => void refresh(),
    onError,
  });

  const remove = useMutation({
    mutationFn: () => adminApi.deleteVideo(id),
    onSuccess: () => {
      void refresh();
      router.back();
    },
    onError,
  });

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
    saveTitle.mutate(trimmed);
  }

  async function onDelete() {
    setMessage(undefined);
    const ok = await confirm({
      title: t("admin.deleteVideoTitle"),
      message: t("admin.deleteVideoText", { title: video!.title }),
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (ok) remove.mutate();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.tint} />}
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
          returnKeyType="done"
          onSubmitEditing={onSaveTitle}
        />
        {title.trim() !== video.title ? (
          <Button title={t("admin.saveTitle")} onPress={onSaveTitle} loading={saveTitle.isPending} />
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
            accessibilityLabel={active ? t("admin.deactivateVideo") : t("admin.activateVideo")}
          />
        </View>
        <Text style={styles.meta}>{t("admin.durationValue", { duration: formatDuration(video.durationSeconds) })}</Text>

        <Completions detail={detail} />

        <View style={{ marginTop: spacing.lg }}>
          <Button title={t("admin.deleteVideo")} variant="dangerSoft" onPress={() => void onDelete()} loading={remove.isPending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Completions({ detail }: { detail: AdminVideoDetail }) {
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
      <Text style={styles.section}>{t("admin.completions", { count: detail.totalCompleted })}</Text>
      {detail.companies.length === 0 ? <Text style={styles.meta}>{t("admin.noCompletions")}</Text> : null}
      {detail.companies.map(({ company, employees }) => (
        <View key={company.id} style={styles.companyCard}>
          <View style={styles.companyHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.companyName}>{company.name}</Text>
              <Text style={styles.meta}>{company.code}</Text>
            </View>
            <Badge label={t("admin.people", { count: employees.length })} kind="info" />
          </View>
          {employees.map((e) => (
            <EmployeeRow key={e.id} employee={e} />
          ))}
        </View>
      ))}
    </View>
  );
}

function EmployeeRow({ employee: e }: { employee: VideoCompletion }) {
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
