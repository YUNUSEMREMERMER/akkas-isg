import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Centered } from "@/components/ui";
import { colors, font } from "@/theme";

/** Kayıttan sonra veya onay bekleyen hesapla giriş denenince gösterilir. */
export default function PendingScreen() {
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  return (
    <Centered>
      <Ionicons name="time-outline" size={64} color={colors.accent} />
      <Text style={{ fontSize: font.xl, fontWeight: "700", color: colors.primary, textAlign: "center" }}>
        {registered ? "Kaydınız alındı" : "Hesabınız onay bekliyor"}
      </Text>
      <Text style={{ fontSize: font.md, color: colors.textMuted, textAlign: "center", lineHeight: 22 }}>
        Firma yetkiliniz kaydınızı onayladıktan sonra kullanıcı adınız ve şifrenizle giriş yapabilirsiniz.
      </Text>
      <Button title="Giriş Ekranına Dön" onPress={() => router.dismissTo("/login")} />
    </Centered>
  );
}
