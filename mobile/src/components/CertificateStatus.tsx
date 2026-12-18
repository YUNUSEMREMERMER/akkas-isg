import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { CertificateRef, ProgressStatus } from "@/api/company";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n";
import { font, fonts, makeStyles, spacing, useTheme } from "@/theme";

/** Tamamlanan eğitimde sertifika durumu: hazır mı, yöneticiden mi bekleniyor. */
export function CertificateStatus({ progress, certificate }: { progress: { status: ProgressStatus }; certificate: CertificateRef | null }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { t } = useI18n();
  const manager = useAuth().user?.company?.manager;
  if (progress.status !== "COMPLETED") return null;
  if (certificate) {
    return (
      <View style={styles.row}>
        <Ionicons name="ribbon" size={16} color={colors.success} />
        <Text style={[styles.text, { color: colors.success }]}>{t("employee.certificateReady")}</Text>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <Ionicons name="time-outline" size={16} color={colors.warning} />
      <Text style={[styles.text, { color: colors.warning }]}>{manager
          ? t("employee.certificateAwaitingFrom", { name: `${manager.firstName} ${manager.lastName}` })
          : t("employee.certificateAwaiting")}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  text: { fontSize: font.sm, fontFamily: fonts.semibold, flexShrink: 1 },
}));
