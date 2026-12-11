import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Certificate } from "@/api/company";
import { Banner, Button } from "@/components/ui";
import { formatDate, formatDuration } from "@/lib/format";
import { openPdf, sharePdf } from "@/lib/pdf";
import { useI18n } from "@/i18n";
import { colors, font, radius, spacing } from "@/theme";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Sertifika detayı: yetkili ve çalışan ekranlarında ortak. */
export function CertificateView({ certificate: c }: { certificate: Certificate }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<"open" | "share">();
  const [error, setError] = useState<string>();

  async function run(kind: "open" | "share") {
    if (!c.pdfUrl) return;
    setError(undefined);
    setBusy(kind);
    try {
      if (kind === "open") await openPdf(c.pdfUrl);
      else await sharePdf(c.pdfUrl, t("certificate.fileName", { number: c.certificateNumber, name: c.employeeFullName }));
    } catch {
      setError(t("certificate.pdfFailed"));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.head}>
          <Ionicons name="ribbon" size={32} color={colors.accent} />
          <Text style={styles.title}>{t("certificate.heading")}</Text>
          <Text style={styles.number}>{c.certificateNumber}</Text>
        </View>
        <Text style={styles.name}>{c.employeeFullName}</Text>
        <Text style={styles.training}>“{c.videoTitle}”</Text>
        <View style={styles.divider} />
        <Row label={t("common.company")} value={c.companyName} />
        <Row label={t("certificate.trainingDuration")} value={formatDuration(c.videoDurationSeconds)} />
        <Row label={t("certificate.completedDate")} value={formatDate(c.completedAt)} />
        <Row label={t("certificate.issuedDate")} value={formatDate(c.issuedAt)} />
        <Row label={t("certificate.issuer")} value={c.issuerFullName} />
      </View>
      {error ? <Banner>{error}</Banner> : null}
      {c.pdfUrl ? (
        <>
          <Button title={t("certificate.viewPdf")} onPress={() => void run("open")} loading={busy === "open"} disabled={!!busy} />
          <Button
            title={t("certificate.share")}
            variant="secondary"
            onPress={() => void run("share")}
            loading={busy === "share"}
            disabled={!!busy}
          />
        </>
      ) : (
        <Banner kind="info">{t("certificate.pdfPreparing")}</Banner>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  head: { alignItems: "center", gap: spacing.xs },
  title: { fontSize: font.xl, fontWeight: "800", color: colors.primary, letterSpacing: 4 },
  number: { fontSize: font.sm, color: colors.textMuted },
  name: { fontSize: font.xl, fontWeight: "700", color: colors.text, textAlign: "center" },
  training: { fontSize: font.md, fontWeight: "600", color: colors.primary, textAlign: "center" },
  divider: { height: 1, backgroundColor: colors.accent, opacity: 0.5, marginVertical: spacing.xs },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  label: { fontSize: font.sm, color: colors.textMuted },
  value: { fontSize: font.sm, color: colors.text, fontWeight: "600", flexShrink: 1, textAlign: "right" },
});
