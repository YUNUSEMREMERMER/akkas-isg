import { Tabs } from "expo-router";
import { tabIcon, tabScreenOptions } from "@/components/tabOptions";

export default function ManagerLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: "Ana Sayfa", tabBarIcon: tabIcon("home-outline") }} />
      <Tabs.Screen name="employees" options={{ title: "Çalışanlar", tabBarIcon: tabIcon("people-outline") }} />
      <Tabs.Screen name="certificates" options={{ title: "Sertifikalar", tabBarIcon: tabIcon("ribbon-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
