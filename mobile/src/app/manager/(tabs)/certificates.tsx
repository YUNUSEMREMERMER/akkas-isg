import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { EmptyState, ListRow, nextPageParam, PagedList, SearchBar } from "@/components/list";
import { formatDate } from "@/lib/format";
import { useDebounced } from "@/lib/useDebounced";
import { colors, font, radius, spacing } from "@/theme";

export default function CertificatesScreen() {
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
              <Ionicons name="ribbon-outline" size={26} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingTitle}>{pending} eğitim sertifika bekliyor</Text>
                <Text style={styles.pendingText}>Tamamlanan eğitimler için sertifika oluşturun</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </Pressable>
          ) : null}
          <SearchBar value={search} onChangeText={setSearch} placeholder="Çalışan, eğitim veya sertifika no" />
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
          <EmptyState icon="search-outline" title="Sonuç bulunamadı" />
        ) : (
          <EmptyState
            icon="ribbon-outline"
            title="Henüz sertifika oluşturulmadı"
            message="Çalışanlarınız eğitimleri tamamladığında buradan sertifika oluşturabilirsiniz."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  pending: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pendingTitle: { color: colors.white, fontSize: font.md, fontWeight: "700" },
  pendingText: { color: "#C9D3E0", fontSize: font.sm },
});
