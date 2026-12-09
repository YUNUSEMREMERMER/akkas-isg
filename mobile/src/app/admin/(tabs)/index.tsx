import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/admin";
import { managerBadge } from "@/components/badges";
import { EmptyState, FilterChips, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { Button } from "@/components/ui";
import { useDebounced } from "@/lib/useDebounced";
import { spacing } from "@/theme";

type StatusFilter = "ALL" | "ACTIVE" | "PASSIVE";
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Tümü" },
  { value: "ACTIVE", label: "Aktif" },
  { value: "PASSIVE", label: "Pasif" },
];

export default function ManagersScreen() {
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
          <SearchBar value={search} onChangeText={setSearch} placeholder="Ad, kullanıcı adı, firma kodu veya unvan" />
          <FilterChips<StatusFilter> options={FILTERS} value={status} onChange={setStatus} />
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
          <EmptyState icon="search-outline" title="Sonuç bulunamadı" />
        ) : (
          <View style={{ gap: spacing.lg }}>
            <EmptyState
              icon="business-outline"
              title="Henüz firma yetkilisi yok"
              message="Uygulamayı kullanacak her firma için bir yetkili hesabı oluşturun."
            />
            <Button title="Yetkili Oluştur" onPress={() => router.push("/admin/managers/new")} />
          </View>
        )
      }
    />
  );
}
