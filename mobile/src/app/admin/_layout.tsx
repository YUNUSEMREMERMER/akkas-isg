import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";

/** Admin: sekmeler + sekmelerin üstünde açılan detay/form ekranları. */
export default function AdminStack() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="managers/new" options={{ title: t("admin.newManagerTitle") }} />
      <Stack.Screen name="managers/[id]" options={{ title: t("admin.managerTitle") }} />
      <Stack.Screen name="videos/[id]" options={{ title: t("admin.videoTitle") }} />
    </Stack>
  );
}
