import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { managerBadge } from "@/components/badges";
import { EmptyState, FilterChips, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Button } from "@/components/ui";
import { useI18n, type TKey } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { spacing } from "@/theme";

type StatusFilter = "ALL" | "ACTIVE" | "PASSIVE";
const FILTERS: { value: StatusFilter; label: TKey }[] = [
  { value: "ALL", label: "common.all" },
  { value: "ACTIVE", label: "common.active" },
  { value: "PASSIVE", label: "common.passive" },
];

export default function ManagersScreen() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const q = useDebounced(search.trim());

  const query = useInfiniteQuery({
    queryKey: ["admin", "managers", { search: q, status }],
    queryFn: ({ pageParam }) =>
      adminApi.listManagers({ page: pageParam, search: q || undefined, status: status === "ALL" ? undefined : status }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  return (
    <PagedList
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("admin.managerSearch")} />
          <FilterChips<StatusFilter> options={FILTERS.map((f) => ({ value: f.value, label: t(f.label) }))} value={status} onChange={setStatus} />
        </View>
      }
      renderItem={({ item }) => (
        <ListRow
          title={`${item.firstName} ${item.lastName}`}
          subtitle={`${item.company.name} · ${item.company.code}\n@${item.username}`}
          right={managerBadge(item)}
          onPress={() => router.push({ pathname: "/admin/managers/[id]", params: { id: item.id } })}
        />
      )}
      empty={
        q || status !== "ALL" ? (
          <EmptyState icon="search-outline" title={t("common.noResults")} />
        ) : (
          <View style={{ gap: spacing.lg }}>
            <EmptyState
              icon="business-outline"
              title={t("admin.noManagers")}
              message={t("admin.noManagersText")}
            />
            <Button title={t("admin.createManagerShort")} onPress={() => router.push("/admin/managers/new")} />
          </View>
        )
      }
    />
  );
}
