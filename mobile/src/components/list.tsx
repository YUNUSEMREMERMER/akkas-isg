import { type ReactElement, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { Page } from "@/api/types";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText(v: string): void; placeholder: string }) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardAppearance={scheme}
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={placeholder}
      />
      {value ? (
        <Pressable onPress={() => onChangeText("")} hitSlop={10} accessibilityLabel={t("common.clearSearch")}>
          <Ionicons name="close-circle" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
}) {
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.chip, active && styles.chipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type BadgeKind = "success" | "muted" | "warning" | "danger" | "info";

export function Badge({ label, kind }: { label: string; kind: BadgeKind }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const palette: Record<BadgeKind, [string, string]> = {
    success: [colors.successBg, colors.success],
    muted: [colors.mutedBg, colors.textMuted],
    warning: [colors.warningBg, colors.warning],
    danger: [colors.dangerBg, colors.danger],
    info: [colors.infoBg, colors.tint],
  };
  const [bg, fg] = palette[kind];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = "file-tray-outline", title, message }: { icon?: keyof typeof Ionicons.glyphMap; title: string; message?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={44} color={colors.border} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyText}>{message}</Text> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry(): void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const message = error instanceof ApiError ? error.message : t("common.unexpectedError");
  return (
    <View style={styles.empty}>
      <Ionicons name="cloud-offline-outline" size={44} color={colors.danger} />
      <Text style={styles.emptyText}>{message}</Text>
      <Button title={t("common.retry")} variant="secondary" onPress={onRetry} />
    </View>
  );
}

export function Loading() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.tint} />
    </View>
  );
}

/**
 * Sayfalı API listesi: aşağı çekince yenilenir, sona gelince sonraki sayfayı yükler.
 */
export function PagedList<T extends { id: string }>({
  query,
  renderItem,
  header,
  empty,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<T>>>;
  renderItem: ListRenderItem<T>;
  header?: ReactElement;
  empty: ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ gap: spacing.md, marginBottom: spacing.md }}
      contentContainerStyle={styles.listContent}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={colors.tint}
        />
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      ListEmptyComponent={
        query.isPending ? <Loading /> : query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : <>{empty}</>
      }
      ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.lg }} color={colors.tint} /> : undefined}
    />
  );
}

/** Sayfalı listelerde bir sonraki sayfa numarası. */
export function nextPageParam<T>(last: Page<T>): number | undefined {
  return last.page * last.pageSize < last.total ? last.page + 1 : undefined;
}

export function ListRow({ title, subtitle, right, onPress }: { title: string; subtitle?: string; right?: ReactNode; onPress?(): void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      accessibilityRole={onPress ? "button" : undefined}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: font.md, color: colors.text },
  chips: { gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: font.sm, color: colors.text, fontWeight: "500" },
  chipTextActive: { color: colors.white },
  badge: { borderRadius: 999, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: "flex-start" },
  badgeText: { fontSize: 12, fontWeight: "600" },
  empty: { alignItems: "center", justifyContent: "center", padding: spacing.xxl, gap: spacing.md },
  emptyTitle: { fontSize: font.lg, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyText: { fontSize: font.md, color: colors.textMuted, textAlign: "center" },
  listContent: { padding: spacing.lg, flexGrow: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowTitle: { fontSize: font.md, fontWeight: "600", color: colors.text },
  rowSubtitle: { fontSize: font.sm, color: colors.textMuted },
}));
