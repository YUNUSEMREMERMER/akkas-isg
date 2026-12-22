import { Stack } from "expo-router";
import { useStackScreenOptions } from "@/components/stackOptions";
import { useI18n } from "@/i18n";

/** Admin: sekmeler + sekmelerin üstünde açılan detay/form ekranları. */
export default function AdminStack() {
  const screenOptions = useStackScreenOptions();
  const { t } = useI18n();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="managers/new" options={{ title: t("admin.newManagerTitle") }} />
      <Stack.Screen name="managers/[id]" options={{ title: t("admin.managerTitle") }} />
      <Stack.Screen name="trainings/[id]" options={{ title: t("admin.trainingTitle") }} />
      <Stack.Screen name="trainings/companies" options={{ title: t("assign.companiesScreenTitle") }} />
    </Stack>
  );
}
