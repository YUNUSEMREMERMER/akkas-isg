import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";

/** Admin: sekmeler + sekmelerin üstünde açılan detay/form ekranları. */
export default function AdminStack() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="managers/new" options={{ title: "Yeni Firma Yetkilisi" }} />
      <Stack.Screen name="managers/[id]" options={{ title: "Firma Yetkilisi" }} />
      <Stack.Screen name="videos/[id]" options={{ title: "Eğitim Videosu" }} />
    </Stack>
  );
}
