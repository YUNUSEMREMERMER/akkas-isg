import { Tabs } from "expo-router";
import { renderTabBar, tabIcon, useTabScreenOptions } from "@/components/tabOptions";
import { useI18n } from "@/i18n";

export default function EmployeeLayout() {
  const tabScreenOptions = useTabScreenOptions();
  const { t } = useI18n();
  return (
    <Tabs tabBar={renderTabBar} screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: t("employee.trainings"), tabBarIcon: tabIcon("play-circle-outline") }} />
      <Tabs.Screen name="certificates" options={{ title: t("employee.myCertificates"), tabBarIcon: tabIcon("ribbon-outline") }} />
      <Tabs.Screen name="profile" options={{ title: t("common.profile"), tabBarIcon: tabIcon("person-circle-outline") }} />
    </Tabs>
  );
}
