import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { companyApi, type Employee } from "@/api/company";
import { ApiError } from "@/api/client";
import { employeeBadge } from "@/components/employeeBadge";
import { EmptyState, FilterChips, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Banner, Button } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { formatDate } from "@/lib/format";
import { useDebounced } from "@/lib/useDebounced";
import { colors, font, radius, spacing } from "@/theme";

type StatusFilter = "ALL" | "PENDING" | "ACTIVE" | "PASSIVE";
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Tümü" },
  { value: "PENDING", label: "Onay Bekleyen" },
  { value: "ACTIVE", label: "Aktif" },
  { value: "PASSIVE", label: "Pasif" },
];
const isFilter = (v: unknown): v is StatusFilter => FILTERS.some((f) => f.value === v);

export default function EmployeesScreen() {
  const params = useLocalSearchParams<{ status?: string }>();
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
    setMessage({ kind: "error", text: err instanceof ApiError ? err.message : "Beklenmeyen bir hata oluştu." });

  const approve = useMutation({
    mutationFn: (e: Employee) => companyApi.approve(e.id),
    onSuccess: (_r, e) => {
      setMessage({ kind: "success", text: `${e.firstName} ${e.lastName} onaylandı; artık giriş yapabilir.` });
      void refresh();
    },
    onError,
  });

  const reject = useMutation({
    mutationFn: (e: Employee) => companyApi.reject(e.id),
    onSuccess: (_r, e) => {
      setMessage({ kind: "success", text: `${e.firstName} ${e.lastName} kaydı reddedildi.` });
      void refresh();
    },
    onError,
  });

  async function onReject(e: Employee) {
    setMessage(undefined);
    const ok = await confirm({
      title: "Kayıt reddedilsin mi?",
      message: `${e.firstName} ${e.lastName} (${e.username}) kaydı silinir. Kişi isterse yeniden kayıt olabilir.`,
      confirmText: "Reddet",
      destructive: true,
    });
    if (ok) reject.mutate(e);
  }

  const busyId = approve.isPending ? approve.variables?.id : reject.isPending ? reject.variables?.id : undefined;

  return (
    <PagedList
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          {message ? <Banner kind={message.kind}>{message.text}</Banner> : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder="Ad, soyad veya kullanıcı adı" />
          <FilterChips<StatusFilter> options={FILTERS} value={status} onChange={setStatus} />
        </View>
      }
      renderItem={({ item }) =>
        item.status === "PENDING" ? (
          <View style={[styles.pending, busyId === item.id && { opacity: 0.6 }]}>
            <Text style={styles.name}>
              {item.firstName} {item.lastName}
            </Text>
            <Text style={styles.meta}>
              @{item.username} · Kayıt: {formatDate(item.createdAt)}
            </Text>
            <View style={styles.actions}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Reddet"
                  variant="secondary"
                  onPress={() => void onReject(item)}
                  disabled={busyId === item.id}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title="Onayla"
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
            title={`${item.firstName} ${item.lastName}`}
            subtitle={`@${item.username}`}
            right={employeeBadge(item.status)}
            onPress={() => router.push({ pathname: "/manager/employees/[id]", params: { id: item.id } })}
          />
        )
      }
      empty={
        q ? (
          <EmptyState icon="search-outline" title="Sonuç bulunamadı" />
        ) : status === "PENDING" ? (
          <EmptyState icon="checkmark-done-outline" title="Onay bekleyen kayıt yok" />
        ) : (
          <EmptyState
            icon="people-outline"
            title="Henüz çalışan yok"
            message="Çalışanlarınız firma kodunuzla kayıt olduğunda burada görünür. Firma kodunu Ana Sayfa'dan paylaşabilirsiniz."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  pending: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  name: { fontSize: font.md, fontWeight: "600", color: colors.text },
  meta: { fontSize: font.sm, color: colors.textMuted },
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.xs },
});
