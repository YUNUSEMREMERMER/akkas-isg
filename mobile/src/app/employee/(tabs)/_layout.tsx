import { Tabs } from "expo-router";
import { tabIcon, tabScreenOptions } from "@/components/tabOptions";

export default function EmployeeLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: "Eğitimler", tabBarIcon: tabIcon("play-circle-outline") }} />
      <Tabs.Screen name="certificates" options={{ title: "Sertifikalarım", tabBarIcon: tabIcon("ribbon-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
