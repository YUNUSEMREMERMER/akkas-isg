import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Button, Card } from "@/components/ui";
import { colors, font, radius, spacing } from "@/theme";

/**
 * Sistemin ürettiği geçici şifre yalnızca bir kez gösterilir; sunucuda düz metin olarak saklanmaz.
 * Yönetici bu bilgiyi kullanıcıya iletir; kullanıcı ilk girişte kendi şifresini belirler.
 */
export function TemporaryPasswordCard({ username, password }: { username: string; password: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await Clipboard.setStringAsync(`Kullanıcı adı: ${username}\nGeçici şifre: ${password}`);
    setCopied(true);
  }
  return (
    <Card style={{ borderColor: colors.accent, borderWidth: 1 }}>
      <Text style={styles.title}>Giriş bilgileri</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Kullanıcı adı</Text>
        <Text style={styles.value} selectable>
          {username}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>Geçici şifre</Text>
        <Text style={[styles.value, styles.password]} selectable>
          {password}
        </Text>
      </View>
      <Text style={styles.note}>
        Bu şifre yalnızca şimdi gösteriliyor. Kullanıcıya iletin; ilk girişte kendi şifresini belirleyecek.
      </Text>
      <Button title={copied ? "Kopyalandı" : "Bilgileri Kopyala"} variant="secondary" onPress={copy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.lg, fontWeight: "700", color: colors.primary },
  row: { gap: 2 },
  label: { fontSize: font.sm, color: colors.textMuted },
  value: { fontSize: font.lg, color: colors.text, fontWeight: "600" },
  password: {
    fontFamily: "monospace",
    letterSpacing: 1,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignSelf: "flex-start",
  },
  note: { fontSize: font.sm, color: colors.textMuted, lineHeight: 19 },
});
