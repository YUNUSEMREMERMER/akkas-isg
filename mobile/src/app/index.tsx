import { ActivityIndicator, Text } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Centered } from "@/components/ui";
import { NETWORK_ERROR_MESSAGE } from "@/api/client";
import { colors, font } from "@/theme";

/** Giriş noktası: oturuma ve role göre doğru ekrana yönlendirir. */
export default function Index() {
  const { status, user, retry } = useAuth();

  if (status === "loading") {
    return (
      <Centered>
        <ActivityIndicator color={colors.primary} />
      </Centered>
    );
  }

  if (status === "offline") {
    return (
      <Centered>
        <Text style={{ fontSize: font.lg, color: colors.text, textAlign: "center" }}>{NETWORK_ERROR_MESSAGE}</Text>
        <Button title="Tekrar Dene" onPress={retry} />
      </Centered>
    );
  }

  if (!user) return <Redirect href="/login" />;
  if (user.mustChangePassword) return <Redirect href="/set-password" />;
  if (user.role === "ADMIN") return <Redirect href="/admin" />;
  if (user.role === "COMPANY_MANAGER") return <Redirect href="/manager" />;
  return <Redirect href="/employee" />;
}
