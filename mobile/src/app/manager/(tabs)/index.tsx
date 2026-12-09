import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState } from "@/components/list";
import { Button, Card } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

function StatCard({
  label,
  value,
  icon,
  highlight,
  onPress,
}: {
  label: string;
  value?: number;
  icon: keyof typeof Ionicons.glyphMap;
  highlight?: boolean;
  onPress?(): void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.stat, highlight && styles.statHighlight, pressed && { opacity: 0.85 }]}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${label}: ${value ?? "yükleniyor"}`}
    >
      <Ionicons name={icon} size={22} color={highlight ? colors.accent : colors.primary} />
      <Text style={styles.statValue}>{value ?? "–"}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

export default function ManagerHome() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const s = summary.data;
  const company = user?.company;

  async function shareCode() {
    if (!company) return;
    await Share.share({
      message: `AKKAŞ İSG uygulamasını indirip "Firma koduyla kayıt olun" ekranından kayıt olun. Firma kodumuz: ${company.code}`,
    });
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={summary.isRefetching} onRefresh={() => void summary.refetch()} tintColor={colors.primary} />
      }
    >
      <View>
        <Text style={styles.hello}>Merhaba {user?.firstName}</Text>
        <Text style={styles.company}>{company?.name}</Text>
      </View>

      {summary.isError ? <ErrorState error={summary.error} onRetry={() => void summary.refetch()} /> : null}

      <View style={styles.grid}>
        <StatCard
          label="Onay bekleyen kayıt"
          value={s?.pending}
          icon="person-add-outline"
          highlight={!!s?.pending}
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "PENDING" } })}
        />
        <StatCard
          label="Sertifika bekleyen"
          value={s?.pendingCertificates}
          icon="ribbon-outline"
          highlight={!!s?.pendingCertificates}
          onPress={() => router.push("/manager/certificates/pending")}
        />
        <StatCard
          label="Aktif çalışan"
          value={s?.active}
          icon="people-outline"
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "ACTIVE" } })}
        />
        <StatCard
          label="Pasif çalışan"
          value={s?.passive}
          icon="person-remove-outline"
          onPress={() => router.push({ pathname: "/manager/employees", params: { status: "PASSIVE" } })}
        />
      </View>

      {company ? (
        <Card>
          <Text style={styles.cardTitle}>Firma kodu</Text>
          <Text style={styles.code} selectable>
            {company.code}
          </Text>
          <Text style={styles.note}>
            Çalışanlarınız uygulamayı indirip kayıt ekranında bu kodu girerek kayıt olur. Kayıtları onayladığınızda
            eğitimlere başlayabilirler.
          </Text>
          <Button title="Firma Kodunu Paylaş" variant="secondary" onPress={() => void shareCode()} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  hello: { fontSize: font.xl, fontWeight: "700", color: colors.primary },
  company: { fontSize: font.md, color: colors.textMuted, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  stat: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statHighlight: { borderColor: colors.accent, borderWidth: 1.5 },
  statValue: { fontSize: 28, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: font.sm, color: colors.textMuted },
  cardTitle: { fontSize: font.sm, color: colors.textMuted },
  code: { fontSize: 26, fontWeight: "800", color: colors.primary, letterSpacing: 2 },
  note: { fontSize: font.sm, color: colors.textMuted, lineHeight: 19 },
});
