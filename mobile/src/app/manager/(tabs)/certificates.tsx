import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { EmptyState, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { font, makeStyles, radius, spacing, useTheme } from "@/theme";

export default function CertificatesScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const pending = summary.data?.pendingCertificates ?? 0;

  const query = useInfiniteQuery({
    queryKey: ["company", "certificates", { search: q }],
    queryFn: ({ pageParam }) => companyApi.listCertificates({ page: pageParam, search: q || undefined }),
    initialPageParam: 1,
    getNextPageParam: nextPageParam,
  });

  return (
    <PagedList
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          {pending > 0 ? (
            <Pressable
              style={({ pressed }) => [styles.pending, pressed && { opacity: 0.85 }]}
              onPress={() => router.push("/manager/certificates/pending")}
              accessibilityRole="button"
            >
              <Ionicons name="ribbon-outline" size={26} color={colors.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingTitle}>{t("manager.awaitingTrainings", { count: pending })}</Text>
                <Text style={styles.pendingText}>{t("manager.awaitingText")}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </Pressable>
          ) : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("manager.certificateSearch")} />
        </View>
      }
      renderItem={({ item }) => (
        <ListRow
          title={item.employeeFullName}
          subtitle={`${item.videoTitle}\n${item.certificateNumber} · ${formatDate(item.issuedAt)}`}
          onPress={() => router.push({ pathname: "/manager/certificates/[id]", params: { id: item.id } })}
        />
      )}
      empty={
        q ? (
          <EmptyState icon="search-outline" title={t("common.noResults")} />
        ) : (
          <EmptyState
            icon="ribbon-outline"
            title={t("manager.noCertificates")}
            message={t("manager.noCertificatesText")}
          />
        )
      }
    />
  );
}

const useStyles = makeStyles((colors) => ({
  pending: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pendingTitle: { color: colors.white, fontSize: font.md, fontWeight: "700" },
  pendingText: { color: "rgba(255,255,255,0.85)", fontSize: font.sm },
}));
