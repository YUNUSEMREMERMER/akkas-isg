import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import type { Role } from "@/api/types";
import { Button, Card, Screen } from "@/components/ui";
import { colors, font } from "@/theme";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  COMPANY_MANAGER: "Firma Yetkilisi",
  EMPLOYEE: "Firma Çalışanı",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

/** Üç rolün de profil sekmesi: kullanıcı ve firma bilgileri, şifre değiştirme, çıkış. */
export function ProfileScreen() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <Screen>
      <Card>
        <Text style={styles.name}>
          {user.firstName} {user.lastName}
        </Text>
        <Row label="Kullanıcı adı" value={user.username} />
        <Row label="Rol" value={ROLE_LABEL[user.role]} />
      </Card>
      {user.company ? (
        <Card>
          <Text style={styles.section}>Firma Bilgileri</Text>
          <Row label="Firma unvanı" value={user.company.name} />
          <Row label="Firma kodu" value={user.company.code} />
        </Card>
      ) : null}
      <Button title="Şifre Değiştir" variant="secondary" onPress={() => router.push("/change-password")} />
      <Button title="Çıkış Yap" variant="danger" onPress={() => void signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: font.xl, fontWeight: "700", color: colors.primary },
  section: { fontSize: font.lg, fontWeight: "700", color: colors.primary },
  row: { gap: 2 },
  rowLabel: { fontSize: font.sm, color: colors.textMuted },
  rowValue: { fontSize: font.md, color: colors.text, fontWeight: "500" },
});
