import { Tabs } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { renderTabBar, tabIcon, useTabScreenOptions } from "@/components/tabOptions";
import { useI18n } from "@/i18n";
import { useTheme } from "@/theme";

export default function ManagerTabs() {
  const tabScreenOptions = useTabScreenOptions();
  const { colors } = useTheme();
  const { t } = useI18n();
  // Sekme rozetleri: onay bekleyen çalışan ve sertifika bekleyen eğitim sayısı
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const badge = (n?: number) => (n ? n : undefined);
  return (
    <Tabs tabBar={renderTabBar} screenOptions={{ ...tabScreenOptions, tabBarBadgeStyle: { backgroundColor: colors.accent } }}>
      <Tabs.Screen name="index" options={{ title: t("manager.home"), tabBarIcon: tabIcon("home-outline") }} />
      <Tabs.Screen
        name="employees"
        options={{ title: t("manager.employees"), tabBarIcon: tabIcon("people-outline"), tabBarBadge: badge(summary.data?.pending) }}
      />
      <Tabs.Screen
        name="certificates"
        options={{
          title: t("manager.certificates"),
          tabBarIcon: tabIcon("ribbon-outline"),
          tabBarBadge: badge(summary.data?.pendingCertificates),
        }}
      />
      <Tabs.Screen name="profile" options={{ title: t("common.profile"), tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
