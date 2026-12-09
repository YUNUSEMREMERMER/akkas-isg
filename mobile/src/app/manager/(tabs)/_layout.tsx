import { Tabs } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { companyApi } from "@/api/company";
import { tabIcon, tabScreenOptions } from "@/components/tabOptions";
import { colors } from "@/theme";

export default function ManagerTabs() {
  // Sekme rozetleri: onay bekleyen çalışan ve sertifika bekleyen eğitim sayısı
  const summary = useQuery({ queryKey: ["company", "summary"], queryFn: companyApi.summary });
  const badge = (n?: number) => (n ? n : undefined);
  return (
    <Tabs screenOptions={{ ...tabScreenOptions, tabBarBadgeStyle: { backgroundColor: colors.accent } }}>
      <Tabs.Screen name="index" options={{ title: "Ana Sayfa", tabBarIcon: tabIcon("home-outline") }} />
      <Tabs.Screen
        name="employees"
        options={{ title: "Çalışanlar", tabBarIcon: tabIcon("people-outline"), tabBarBadge: badge(summary.data?.pending) }}
      />
      <Tabs.Screen
        name="certificates"
        options={{
          title: "Sertifikalar",
          tabBarIcon: tabIcon("ribbon-outline"),
          tabBarBadge: badge(summary.data?.pendingCertificates),
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
