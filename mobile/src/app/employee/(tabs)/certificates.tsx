import { FlatList, RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { myApi } from "@/api/my";
import { EmptyState, ErrorState, ListRow, Loading } from "@/components/list";
import { IconBox, PageHeader, TAB_BAR_SPACE } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { spacing, useTheme } from "@/theme";
import { usePullRefresh } from "@/lib/usePullRefresh";

export default function MyCertificatesScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const query = useQuery({ queryKey: ["my", "certificates"], queryFn: myApi.certificates });
  const pull = usePullRefresh(query.refetch);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <FlatList
      style={{ backgroundColor: colors.background, marginTop: insets.top }}
      data={query.data.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{
        paddingHorizontal: spacing.xl - 4,
        paddingTop: spacing.lg,
        paddingBottom: TAB_BAR_SPACE + insets.bottom,
        flexGrow: 1,
      }}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={{ marginBottom: spacing.lg }}>
          <PageHeader title={t("employee.myCertificates")} />
        </View>
      }
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      refreshControl={<RefreshControl {...pull} tintColor={colors.tint} />}
      renderItem={({ item }) => (
        <ListRow
          leading={<IconBox name="ribbon-outline" tone="success" size={44} />}
          title={item.trainingTitle}
          subtitle={`${item.certificateNumber} · ${formatDate(item.issuedAt)}`}
          onPress={() => router.push({ pathname: "/employee/certificates/[id]", params: { id: item.id } })}
        />
      )}
      ListEmptyComponent={
        <EmptyState icon="ribbon-outline" title={t("employee.noCertificates")} message={t("employee.noCertificatesText")} />
      }
    />
  );
}
