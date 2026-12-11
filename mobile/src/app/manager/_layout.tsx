import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";

/** Firma yetkilisi: sekmeler + üstte açılan detay ekranları. */
export default function ManagerStack() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="employees/[id]" options={{ title: t("manager.employee") }} />
      <Stack.Screen name="certificates/pending" options={{ title: t("manager.pendingCertificatesTitle") }} />
      <Stack.Screen name="certificates/[id]" options={{ title: t("common.certificate") }} />
    </Stack>
  );
}
