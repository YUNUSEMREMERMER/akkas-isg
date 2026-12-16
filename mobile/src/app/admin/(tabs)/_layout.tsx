import { Tabs } from "expo-router";
import { renderTabBar, tabIcon, useTabScreenOptions } from "@/components/tabOptions";
import { useI18n } from "@/i18n";

export default function AdminTabs() {
  const tabScreenOptions = useTabScreenOptions();
  const { t } = useI18n();
  return (
    <Tabs tabBar={renderTabBar} screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="index"
        options={{
          title: t("admin.managersTitle"),
          tabBarLabel: t("admin.managersTab"),
          tabBarIcon: tabIcon("people-outline"),
        }}
      />
      <Tabs.Screen
        name="trainings"
        options={{ title: t("admin.trainingsTitle"), tabBarLabel: t("admin.trainingsTab"), tabBarIcon: tabIcon("play-circle-outline") }}
      />
      <Tabs.Screen name="profile" options={{ title: t("common.profile"), tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
