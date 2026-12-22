import { useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type AdminTrainingListItem, type TrainingStatus } from "@/api/admin";
import { ApiError } from "@/api/client";
import { Badge, EmptyState, FilterChips, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Banner, PageHeader } from "@/components/ui";
import { VideoCover } from "@/components/VideoCover";
import { confirm } from "@/lib/confirm";
import { formatDuration } from "@/lib/format";
import { useI18n, type TKey } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

type StatusFilter = "ALL" | TrainingStatus;
const FILTERS: { value: StatusFilter; label: TKey }[] = [
  { value: "ALL", label: "common.all" },
  { value: "ACTIVE", label: "common.active" },
  { value: "PASSIVE", label: "common.passive" },
];

export default function AdminTrainingsScreen() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [error, setError] = useState<string>();
  const q = useDebounced(search.trim());

  const query = useInfiniteQuery({
    queryKey: ["admin", "trainings", { search: q, status }],
    queryFn: ({ pageParam }) =>
      adminApi.listTrainings({ page: pageParam, search: q || undefined, status: status === "ALL" ? undefined : status }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : t("common.unexpectedError"));
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "trainings"] });

  const setTrainingStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: TrainingStatus }) => adminApi.setTrainingStatus(id, next),
    onSuccess: invalidate,
    onError,
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteTraining(id),
    onSuccess: invalidate,
    onError,
  });

  async function onDelete(training: AdminTrainingListItem) {
    setError(undefined);
    const ok = await confirm({
      title: t("admin.deleteTrainingTitle"),
      message: t("admin.deleteTrainingText", { title: training.title }),
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (ok) remove.mutate(training.id);
  }

  const busyId = setTrainingStatus.isPending ? setTrainingStatus.variables?.id : remove.isPending ? remove.variables : undefined;

  return (
    <PagedList
      tab
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          <PageHeader title={t("admin.trainingsTitle")} />
          {error ? <Banner>{error}</Banner> : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("admin.trainingSearch")} />
          <FilterChips<StatusFilter> options={FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} />
        </View>
      }
      renderItem={({ item }) => (
        <TrainingRow
          training={item}
          busy={busyId === item.id}
          onToggle={(next) => {
            setError(undefined);
            setTrainingStatus.mutate({ id: item.id, next });
          }}
          onDelete={() => void onDelete(item)}
        />
      )}
      empty={
        q || status !== "ALL" ? (
          <EmptyState icon="search-outline" title={t("common.noResults")} />
        ) : (
          <EmptyState icon="videocam-outline" title={t("admin.noTrainings")} />
        )
      }
    />
  );
}

function TrainingRow({
  training: video,
  busy,
  onToggle,
  onDelete,
}: {
  training: AdminTrainingListItem;
  busy: boolean;
  onToggle(next: TrainingStatus): void;
  onDelete(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const active = video.status === "ACTIVE";
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/admin/trainings/[id]", params: { id: video.id } })}
      style={({ pressed }) => [styles.card, busy && { opacity: 0.6 }, pressed && { transform: [{ scale: 0.985 }] }]}
      accessibilityRole="button"
      accessibilityLabel={t("admin.trainingDetails", { title: video.title })}
    >
      <VideoCover id={video.id} coverUrl={video.coverUrl} style={styles.cover} iconSize={24} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.title} numberOfLines={2}>
          {video.title}
        </Text>
        <Text style={styles.meta}>
          {t("common.videoCount", { count: video.videoCount })} · {formatDuration(video.durationSeconds)}
        </Text>
        <View style={styles.badges}>
          <Badge label={active ? t("common.active") : t("common.passive")} kind={active ? "success" : "muted"} />
          {video.companyCount > 0 ? (
            <Badge label={t("admin.companyCount", { count: video.companyCount })} kind="info" />
          ) : (
            <Badge label={t("admin.notAssigned")} kind="warning" />
          )}
        </View>
      </View>
      <View style={styles.actions}>
        <Switch
          value={active}
          disabled={busy}
          onValueChange={(v) => onToggle(v ? "ACTIVE" : "PASSIVE")}
          trackColor={{ true: colors.success, false: colors.border }}
          accessibilityLabel={t(active ? "admin.trainingDeactivateA11y" : "admin.trainingActivateA11y", { title: video.title })}
        />
        <Pressable onPress={onDelete} disabled={busy} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("admin.trainingDeleteA11y", { title: video.title })}>
          <Ionicons name="trash-outline" size={22} color={colors.danger} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: "row",
    gap: spacing.md + 2,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadow(colors, 1),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  cover: { width: 92, height: 72, borderRadius: radius.md },
  title: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  actions: { alignItems: "center", gap: spacing.md },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
}));
