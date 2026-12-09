import { Pressable } from "react-native";
import { router, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { tabIcon, tabScreenOptions } from "@/components/tabOptions";
import { colors } from "@/theme";

export default function AdminTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Firma Yetkilileri",
          tabBarLabel: "Yetkililer",
          tabBarIcon: tabIcon("people-outline"),
          headerRight: () => (
            <Pressable
              onPress={() => router.push("/admin/managers/new")}
              hitSlop={12}
              style={{ marginRight: 16 }}
              accessibilityRole="button"
              accessibilityLabel="Yeni firma yetkilisi"
            >
              <Ionicons name="add-circle-outline" size={26} color={colors.white} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="videos"
        options={{ title: "Eğitim Videoları", tabBarLabel: "Videolar", tabBarIcon: tabIcon("play-circle-outline") }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
