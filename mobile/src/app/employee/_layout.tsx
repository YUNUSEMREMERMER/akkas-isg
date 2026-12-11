import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";

/** Firma çalışanı: sekmeler + video oynatıcı ve sertifika detayı. */
export default function EmployeeStack() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="videos/[id]" options={{ title: t("employee.training") }} />
      <Stack.Screen name="certificates/[id]" options={{ title: t("common.certificate") }} />
    </Stack>
  );
}
