import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { companyApi, type Employee } from "@/api/company";
import { ApiError } from "@/api/client";
import { employeeBadge } from "@/components/employeeBadge";
import { EmptyState, FilterChips, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Avatar, Banner, Button, PageHeader } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate } from "@/lib/format";
import { useI18n, type TKey } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { font, fonts, makeStyles, radius, shadow, spacing } from "@/theme";

type StatusFilter = "ALL" | "PENDING" | "ACTIVE" | "PASSIVE";
const FILTERS: { value: StatusFilter; label: TKey }[] = [
  { value: "ALL", label: "common.all" },
  { value: "PENDING", label: "manager.pendingFilter" },
  { value: "ACTIVE", label: "common.active" },
  { value: "PASSIVE", label: "common.passive" },
];
const isFilter = (v: unknown): v is StatusFilter => FILTERS.some((f) => f.value === v);

export default function EmployeesScreen() {
  const styles = useStyles();
  const params = useLocalSearchParams<{ status?: string }>();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(isFilter(params.status) ? params.status : "ALL");
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string }>();
  const q = useDebounced(search.trim());

  // Ana sayfadaki sayaçlardan gelinince filtre ona göre seçilir
  useEffect(() => {
    if (isFilter(params.status)) setStatus(params.status);
  }, [params.status]);

  const query = useInfiniteQuery({
    queryKey: ["company", "employees", { search: q, status }],
    queryFn: ({ pageParam }) =>
      companyApi.listEmployees({ page: pageParam, search: q || undefined, status: status === "ALL" ? undefined : status }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["company"] });
  const onError = (err: unknown) =>
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : t("common.unexpectedError") });

  const approve = useMutation({
    mutationFn: (e: Employee) => companyApi.approve(e.id),
    onSuccess: (_r, e) => {
      setMessage({ kind: "success", text: t("manager.approved", { name: `${e.firstName} ${e.lastName}` }) });
      void refresh();
    },
    onError,
  });

  const reject = useMutation({
    mutationFn: (e: Employee) => companyApi.reject(e.id),
    onSuccess: (_r, e) => {
      setMessage({ kind: "success", text: t("manager.rejected", { name: `${e.firstName} ${e.lastName}` }) });
      void refresh();
    },
    onError,
  });

  async function onReject(e: Employee) {
    setMessage(undefined);
    const ok = await confirm({
      title: t("manager.rejectTitle"),
      message: t("manager.rejectText", { name: `${e.firstName} ${e.lastName}`, username: e.username }),
      confirmText: t("common.reject"),
      destructive: true,
    });
    if (ok) reject.mutate(e);
  }

  const busyId = approve.isPending ? approve.variables?.id : reject.isPending ? reject.variables?.id : undefined;

  return (
    <PagedList
      tab
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          <PageHeader title={t("manager.employees")} />
          {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("manager.employeeSearch")} />
          <FilterChips<StatusFilter> options={FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} />
        </View>
      }
      renderItem={({ item }) =>
        item.status === "PENDING" ? (
          <View style={[styles.pending, busyId === item.id && { opacity: 0.6 }]}>
            <View style={styles.pendingHead}>
              <Avatar name={`${item.firstName} ${item.lastName}`} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>
                  {item.firstName} {item.lastName}
                </Text>
                <Text style={styles.meta}>
                  @{item.username} · {t("manager.registeredOn", { date: formatDate(item.createdAt) })}
                </Text>
              </View>
            </View>
            <View style={styles.actions}>
              <View style={{ flex: 1 }}>
                <Button
                  title={t("common.reject")}
                  variant="secondary"
                  onPress={() => void onReject(item)}
                  disabled={busyId === item.id}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={t("common.approve")}
                  onPress={() => {
                    setMessage(undefined);
                    approve.mutate(item);
                  }}
                  loading={approve.isPending && busyId === item.id}
                  disabled={busyId === item.id}
                />
              </View>
            </View>
          </View>
        ) : (
          <ListRow
            leading={<Avatar name={`${item.firstName} ${item.lastName}`} size={42} />}
            title={`${item.firstName} ${item.lastName}`}
            subtitle={`@${item.username}`}
            right={employeeBadge(item.status)}
            onPress={() => router.push({ pathname: "/manager/employees/[id]", params: { id: item.id } })}
          />
        )
      }
      empty={
        q ? (
          <EmptyState icon="search-outline" title={t("common.noResults")} />
        ) : status === "PENDING" ? (
          <EmptyState icon="checkmark-done-outline" title={t("manager.noPending")} />
        ) : (
          <EmptyState
            icon="people-outline"
            title={t("manager.noEmployees")}
            message={t("manager.noEmployeesText")}
          />
        )
      }
    />
  );
}

const useStyles = makeStyles((colors) => ({
  pending: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg - 2,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.warning,
    ...shadow(colors, 1),
  },
  pendingHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  name: { fontSize: font.md, fontFamily: fonts.bold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xs },
}));
