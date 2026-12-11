import { useState } from "react";
import { Image, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type AdminVideo, type VideoStatus } from "@/api/admin";
import { absoluteUrl, ApiError } from "@/api/client";
import { Badge, EmptyState, FilterChips, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Banner } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDuration } from "@/lib/format";
import { useI18n, type TKey } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

type StatusFilter = "ALL" | VideoStatus;
const FILTERS: { value: StatusFilter; label: TKey }[] = [
  { value: "ALL", label: "common.all" },
  { value: "ACTIVE", label: "common.active" },
  { value: "PASSIVE", label: "common.passive" },
];

export default function AdminVideosScreen() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [error, setError] = useState<string>();
  const q = useDebounced(search.trim());

  const query = useInfiniteQuery({
    queryKey: ["admin", "videos", { search: q, status }],
    queryFn: ({ pageParam }) =>
      adminApi.listVideos({ page: pageParam, search: q || undefined, status: status === "ALL" ? undefined : status }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : t("common.unexpectedError"));
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });

  const setVideoStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: VideoStatus }) => adminApi.setVideoStatus(id, next),
    onSuccess: invalidate,
    onError,
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteVideo(id),
    onSuccess: invalidate,
    onError,
  });

  async function onDelete(video: AdminVideo) {
    setError(undefined);
    const ok = await confirm({
      title: t("admin.deleteVideoTitle"),
      message: t("admin.deleteVideoText", { title: video.title }),
      confirmText: t("common.delete"),
      destructive: true,
    });
    if (ok) remove.mutate(video.id);
  }

  const busyId = setVideoStatus.isPending ? setVideoStatus.variables?.id : remove.isPending ? remove.variables : undefined;

  return (
    <PagedList
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          {error ? <Banner>{error}</Banner> : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("admin.videoSearch")} />
          <FilterChips<StatusFilter> options={FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} />
        </View>
      }
      renderItem={({ item }) => (
        <VideoRow
          video={item}
          busy={busyId === item.id}
          onToggle={(next) => {
            setError(undefined);
            setVideoStatus.mutate({ id: item.id, next });
          }}
          onDelete={() => void onDelete(item)}
        />
      )}
      empty={
        q || status !== "ALL" ? (
          <EmptyState icon="search-outline" title={t("common.noResults")} />
        ) : (
          <EmptyState icon="videocam-outline" title={t("admin.noVideos")} />
        )
      }
    />
  );
}

function VideoRow({
  video,
  busy,
  onToggle,
  onDelete,
}: {
  video: AdminVideo;
  busy: boolean;
  onToggle(next: VideoStatus): void;
  onDelete(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const active = video.status === "ACTIVE";
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/admin/videos/[id]", params: { id: video.id } })}
      style={({ pressed }) => [styles.card, (busy || pressed) && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={t("admin.videoDetails", { title: video.title })}
    >
      {video.coverUrl ? (
        <Image source={{ uri: absoluteUrl(video.coverUrl) }} style={styles.cover} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[styles.cover, styles.coverPlaceholder]}>
          <Ionicons name="play" size={22} color={colors.white} />
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.title} numberOfLines={2}>
          {video.title}
        </Text>
        <Text style={styles.meta}>{formatDuration(video.durationSeconds)}</Text>
        <Badge label={active ? t("common.active") : t("common.passive")} kind={active ? "success" : "muted"} />
      </View>
      <View style={styles.actions}>
        <Switch
          value={active}
          disabled={busy}
          onValueChange={(v) => onToggle(v ? "ACTIVE" : "PASSIVE")}
          trackColor={{ true: colors.success, false: colors.border }}
          accessibilityLabel={t(active ? "admin.videoDeactivateA11y" : "admin.videoActivateA11y", { title: video.title })}
        />
        <Pressable onPress={onDelete} disabled={busy} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("admin.videoDeleteA11y", { title: video.title })}>
          <Ionicons name="trash-outline" size={22} color={colors.danger} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cover: { width: 72, height: 48, borderRadius: radius.sm, backgroundColor: colors.border },
  coverPlaceholder: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  title: { fontSize: font.md, fontWeight: "600", color: colors.text },
  meta: { fontSize: font.sm, color: colors.textMuted },
  actions: { alignItems: "center", gap: spacing.md },
}));
