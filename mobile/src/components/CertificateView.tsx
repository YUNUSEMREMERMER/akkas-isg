import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import type { Certificate } from "@/api/company";
import { Glow } from "@/components/Glow";
import { Banner, Button } from "@/components/ui";
import { formatDate, formatDuration } from "@/lib/format";
import { openPdf, sharePdf } from "@/lib/pdf";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, radius, shadow, spacing, useTheme } from "@/theme";

function Detail({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.detail}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Sertifika detayı: yetkili ve çalışan ekranlarında ortak. */
export function CertificateView({ certificate: c }: { certificate: Certificate }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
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
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]} showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <LinearGradient
          colors={[colors.heroFrom, colors.heroMid, colors.heroTo]}
          locations={[0, 0.6, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.band}
        >
          <Glow size={220} color={colors.mint} opacity={0.35} style={{ right: -70, top: -90 }} />
          <Text style={styles.heading}>{t("certificate.heading")}</Text>
          <Text style={styles.number} selectable>
            {c.certificateNumber}
          </Text>
        </LinearGradient>
        <View style={styles.body}>
          <View style={styles.seal}>
            <Image source={require("../../assets/splash-icon.png")} style={styles.sealImage} resizeMode="contain" />
          </View>
          <View style={{ gap: 4 }}>
            <Text style={styles.name}>{c.employeeFullName}</Text>
            <Text style={styles.company}>{c.companyName}</Text>
          </View>
          <View style={styles.training}>
            <Text style={styles.trainingLabel}>{t("certificate.completedTraining")}</Text>
            <Text style={styles.trainingTitle}>{c.trainingTitle}</Text>
          </View>
          <View style={styles.grid}>
            <Detail label={t("certificate.trainingDuration")} value={formatDuration(c.trainingDurationSeconds)} />
            <Detail label={t("certificate.completedShort")} value={formatDate(c.completedAt)} />
            <Detail label={t("certificate.issuedShort")} value={formatDate(c.issuedAt)} />
            <Detail label={t("certificate.issuer")} value={c.issuerFullName} />
          </View>
        </View>
      </View>
      {error ? <Banner>{error}</Banner> : null}
      {c.pdfUrl ? (
        <>
          <Button
            title={t("certificate.viewPdf")}
            icon="document-text-outline"
            onPress={() => void run("open")}
            loading={busy === "open"}
            disabled={!!busy}
          />
          <Button
            title={t("certificate.share")}
            icon="download-outline"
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

const useStyles = makeStyles((colors) => ({
  content: { padding: spacing.xl - 4, gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...shadow(colors, 3),
    borderWidth: colors.shadow === "#000000" ? 1 : 0,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  band: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl - 2,
    paddingTop: spacing.xl - 2,
    paddingBottom: 48,
    gap: 4,
    overflow: "hidden",
  },
  heading: { fontFamily: fonts.bold, fontSize: font.xs, letterSpacing: 3, color: colors.heroLabel },
  number: { fontFamily: fonts.semibold, fontSize: font.sm, color: "rgba(255,255,255,0.85)", fontVariant: ["tabular-nums"] },
  body: { paddingHorizontal: spacing.xl - 2, paddingBottom: spacing.xl - 2, gap: spacing.lg },
  seal: {
    marginTop: -34,
    width: 66,
    height: 66,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow(colors, 2),
  },
  sealImage: { width: 48, height: 48 },
  name: { fontFamily: fonts.extrabold, fontSize: font.xxl - 2, letterSpacing: -0.3, color: colors.text },
  company: { fontFamily: fonts.regular, fontSize: font.md - 1, color: colors.textMuted },
  training: { padding: spacing.lg, borderRadius: radius.md + 2, backgroundColor: colors.surfaceAlt, gap: 4 },
  trainingLabel: { fontFamily: fonts.bold, fontSize: font.xs, letterSpacing: 0.8, color: colors.success },
  trainingTitle: { fontFamily: fonts.bold, fontSize: font.md + 1, color: colors.text, lineHeight: 22 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: spacing.md + 2 },
  detail: { width: "50%", gap: 2, paddingRight: spacing.sm },
  label: { fontFamily: fonts.regular, fontSize: font.xs, color: colors.textMuted },
  value: { fontFamily: fonts.bold, fontSize: font.md - 1, color: colors.text },
}));
