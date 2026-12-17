import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { companyApi, type CertificateProblem, type PendingCertificate } from "@/api/company";
import { ApiError } from "@/api/client";
import { EmptyState, ErrorState, Loading, nextPageParam } from "@/components/list";
import { Banner, Button } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

const keyOf = (p: { employee: { id: string }; training: { id: string } }) => `${p.employee.id}:${p.training.id}`;

/** Tamamlanmış eğitimler için tekli veya toplu sertifika oluşturma. */
export default function PendingCertificatesScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string }>();

  const query = useInfiniteQuery({
    queryKey: ["company", "certificates", "pending"],
    queryFn: ({ pageParam }) => companyApi.pendingCertificates(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const allSelected = items.length > 0 && items.every((i) => selected.has(keyOf(i)));

  const create = useMutation({
    mutationFn: (list: PendingCertificate[]) =>
      companyApi.createCertificates(list.map((i) => ({ employeeId: i.employee.id, trainingId: i.training.id }))),
    onSuccess: (r) => {
      setSelected(new Set());
      setMessage({ kind: "success", text: t("manager.certificatesCreated", { count: r.certificates.length }) });
      void queryClient.invalidateQueries({ queryKey: ["company"] });
    },
    onError: (err) => {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        // Hangi seçimin neden reddedildiğini isimleriyle göster
        const lines = (err.details as CertificateProblem[]).map((d) => {
          const item = items.find((i) => i.employee.id === d.employeeId && i.training.id === d.trainingId);
          return item ? `• ${item.employee.firstName} ${item.employee.lastName} — ${item.training.title}: ${d.message}` : `• ${d.message}`;
        });
        setMessage({ kind: "error", text: `${err.message}\n${lines.join("\n")}` });
        void query.refetch();
      } else {
        setMessage({ kind: "error", text: err instanceof ApiError ? err.message : t("common.unexpectedError") });
      }
    },
  });

  function toggle(key: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function submit() {
    const list = items.filter((i) => selected.has(keyOf(i)));
    if (!list.length) return;
    setMessage(undefined);
    const ok = await confirm({
      title: t("manager.createManyTitle", { count: list.length }),
      message: t("manager.createManyText"),
      confirmText: t("common.create"),
    });
    if (ok) create.mutate(list);
  }

  const pull = usePullRefresh(query.refetch);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={items}
        keyExtractor={keyOf}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
            {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
            {items.length ? (
              <Pressable
                onPress={() => setSelected(allSelected ? new Set() : new Set(items.map(keyOf)))}
                style={styles.selectAll}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: allSelected }}
              >
                <Ionicons name={allSelected ? "checkbox" : "square-outline"} size={22} color={colors.tint} />
                <Text style={styles.selectAllText}>{t("manager.selectAll", { count: items.length })}</Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const key = keyOf(item);
          const checked = selected.has(key);
          return (
            <Pressable
              onPress={() => toggle(key)}
              style={[styles.item, checked && styles.itemChecked]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              accessibilityLabel={`${item.employee.firstName} ${item.employee.lastName}, ${item.training.title}`}
            >
              <Ionicons name={checked ? "checkbox" : "square-outline"} size={22} color={colors.tint} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>
                  {item.employee.firstName} {item.employee.lastName}
                  {item.employee.status === "PASSIVE" ? <Text style={styles.muted}>{t("common.passiveSuffix")}</Text> : null}
                </Text>
                <Text style={styles.training}>{item.training.title}</Text>
                <Text style={styles.muted}>{t("manager.completedOnValue", { date: formatDate(item.completedAt) })}</Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState icon="checkmark-done-outline" title={t("manager.noAwaiting")} message={t("manager.noAwaitingText")} />
        }
      />
      {items.length ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            title={selected.size ? t("manager.createSelected", { count: selected.size }) : t("manager.selectToCreate")}
            onPress={() => void submit()}
            disabled={!selected.size}
            loading={create.isPending}
          />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { padding: spacing.lg, flexGrow: 1 },
  selectAll: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  selectAllText: { fontSize: font.md, color: colors.tint, fontFamily: fonts.semibold },
  item: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemChecked: { borderColor: colors.tint, backgroundColor: colors.selectedBg },
  name: { fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
  training: { fontSize: font.sm, color: colors.tint, fontFamily: fonts.medium },
  muted: { fontSize: font.sm, color: colors.textMuted, fontFamily: fonts.regular },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
}));
