import { FlatList, RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { myApi } from "@/api/my";
import { EmptyState, ErrorState, ListRow, Loading } from "@/components/list";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { spacing, useTheme } from "@/theme";

export default function MyCertificatesScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const query = useQuery({ queryKey: ["my", "certificates"], queryFn: myApi.certificates });
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <FlatList
      data={query.data.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.tint} />}
      renderItem={({ item }) => (
        <ListRow
          title={item.videoTitle}
          subtitle={`${item.certificateNumber} · ${formatDate(item.issuedAt)}`}
          onPress={() => router.push({ pathname: "/employee/certificates/[id]", params: { id: item.id } })}
        />
      )}
      ListEmptyComponent={
        <EmptyState
          icon="ribbon-outline"
          title={t("employee.noCertificates")}
          message={t("employee.noCertificatesText")}
        />
      }
    />
  );
}
