import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { EmptyState, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { HeroCard, IconBox, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/i18n";
import { useDebounced } from "@/lib/useDebounced";
import { font, fonts, makeStyles, spacing, useTheme } from "@/theme";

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
      tab
      query={query}
      header={
        <View style={{ gap: spacing.md }}>
          <PageHeader title={t("manager.certificates")} />
          {pending > 0 ? (
            <Pressable
              onPress={() => router.push("/manager/certificates/pending")}
              accessibilityRole="button"
              style={({ pressed }) => pressed && { transform: [{ scale: 0.985 }] }}
            >
              <HeroCard>
                <View style={styles.pending}>
                  <View style={styles.pendingIcon}>
                    <Ionicons name="ribbon" size={24} color={colors.white} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.pendingTitle}>{t("manager.awaitingTrainings", { count: pending })}</Text>
                    <Text style={styles.pendingText}>{t("manager.awaitingText")}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.white} />
                </View>
              </HeroCard>
            </Pressable>
          ) : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder={t("manager.certificateSearch")} />
        </View>
      }
      renderItem={({ item }) => (
        <ListRow
          leading={<IconBox name="ribbon-outline" tone="success" size={44} />}
          title={item.employeeFullName}
          subtitle={`${item.trainingTitle}\n${item.certificateNumber} · ${formatDate(item.issuedAt)}`}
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
  pending: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  pendingIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  pendingTitle: { color: colors.white, fontSize: font.md, fontFamily: fonts.bold },
  pendingText: { fontFamily: fonts.regular, color: "rgba(255,255,255,0.85)", fontSize: font.sm },
}));
