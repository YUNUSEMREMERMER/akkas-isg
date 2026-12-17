import { type ReactElement, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type ListRenderItem,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { Page } from "@/api/types";
import { ApiError } from "@/api/client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, TAB_BAR_SPACE, tapFeedback } from "@/components/ui";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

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
            onPress={() => {
              tapFeedback();
              onChange(o.value);
            }}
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
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={34} color={colors.tint} />
      </View>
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
      <View style={[styles.emptyIcon, { backgroundColor: colors.dangerBg }]}>
        <Ionicons name="cloud-offline-outline" size={34} color={colors.danger} />
      </View>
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
 * Sekme ekranlarında `tab` verilir: üst güvenli alan ve alttaki yüzen menü için boşluk bırakılır.
 */
export function PagedList<T extends { id: string }>({
  query,
  renderItem,
  header,
  empty,
  tab,
}: {
  query: UseInfiniteQueryResult<InfiniteData<Page<T>>>;
  renderItem: ListRenderItem<T>;
  header?: ReactElement;
  empty: ReactNode;
  tab?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const pull = usePullRefresh(query.refetch);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <FlatList
      // Sekme ekranında liste durum çubuğunun altında başlar: kaydırılan içerik ve yenileme göstergesi saatin altına girmez
      style={tab ? { marginTop: insets.top } : undefined}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ gap: spacing.md, marginBottom: spacing.lg }}
      contentContainerStyle={[
        styles.listContent,
        tab
          ? { paddingTop: spacing.lg, paddingBottom: TAB_BAR_SPACE + insets.bottom }
          : { paddingBottom: insets.bottom + spacing.lg },
      ]}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl {...pull} tintColor={colors.tint} />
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

/** Kart biçiminde liste satırı; başa avatar veya simge (`leading`), sona rozet (`right`) alabilir. */
export function ListRow({
  title,
  subtitle,
  right,
  leading,
  onPress,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  leading?: ReactNode;
  onPress?(): void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && { transform: [{ scale: 0.985 }] }]}
      accessibilityRole={onPress ? "button" : undefined}
    >
      {leading}
      <View style={{ flex: 1, gap: 3 }}>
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
    gap: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    ...shadow(colors, 1),
  },
  searchInput: { fontFamily: fonts.medium, flex: 1, minHeight: 50, fontSize: font.md, color: colors.text },
  chips: { gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg - 2,
    minHeight: 36,
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.semibold, fontSize: font.sm, color: colors.text },
  chipTextActive: { color: colors.white },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  badgeText: { fontFamily: fonts.bold, fontSize: font.xs },
  empty: { alignItems: "center", justifyContent: "center", padding: spacing.xxl, gap: spacing.md },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 26,
    backgroundColor: colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  emptyTitle: { fontFamily: fonts.bold, fontSize: font.lg, color: colors.text, textAlign: "center" },
  emptyText: { fontFamily: fonts.regular, fontSize: font.md, lineHeight: 22, color: colors.textMuted, textAlign: "center" },
  listContent: { padding: spacing.xl - 4, flexGrow: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg - 2,
    padding: spacing.lg,
    ...shadow(colors, 1),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
  },
  rowTitle: { fontFamily: fonts.bold, fontSize: font.md, color: colors.text },
  rowSubtitle: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
}));
