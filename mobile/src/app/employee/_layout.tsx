import { Stack } from "expo-router";
import { useStackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";

/** Firma çalışanı: sekmeler + eğitim detayı, video oynatıcı ve sertifika detayı. */
export default function EmployeeStack() {
  const screenOptions = useStackScreenOptions();
  const { t } = useI18n();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="trainings/[id]" options={{ title: t("employee.training") }} />
      <Stack.Screen name="videos/[id]" options={{ title: t("employee.training") }} />
      <Stack.Screen name="certificates/[id]" options={{ title: t("common.certificate") }} />
    </Stack>
  );
}
