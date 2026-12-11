import { Pressable } from "react-native";
import { router, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { tabIcon, useTabScreenOptions } from "@/components/tabOptions";
import { useI18n } from "@/i18n";
import { useTheme } from "@/theme";

export default function AdminTabs() {
  const tabScreenOptions = useTabScreenOptions();
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="index"
        options={{
          title: t("admin.managersTitle"),
          tabBarLabel: t("admin.managersTab"),
          tabBarIcon: tabIcon("people-outline"),
          headerRight: () => (
            <Pressable
              onPress={() => router.push("/admin/managers/new")}
              hitSlop={12}
              style={{ marginRight: 16 }}
              accessibilityRole="button"
              accessibilityLabel={t("admin.newManager")}
            >
              <Ionicons name="add-circle-outline" size={26} color={colors.white} />
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen
        name="videos"
        options={{ title: t("admin.videosTitle"), tabBarLabel: t("admin.videosTab"), tabBarIcon: tabIcon("play-circle-outline") }}
      />
      <Tabs.Screen name="profile" options={{ title: t("common.profile"), tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
