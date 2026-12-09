import { Tabs } from "expo-router";
import { tabIcon, tabScreenOptions } from "@/components/tabOptions";

export default function AdminLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: "Firma Yetkilileri", tabBarLabel: "Yetkililer", tabBarIcon: tabIcon("people-outline") }} />
      <Tabs.Screen name="videos" options={{ title: "Eğitim Videoları", tabBarLabel: "Videolar", tabBarIcon: tabIcon("play-circle-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
