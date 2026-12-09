import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";

/** Firma yetkilisi: sekmeler + üstte açılan detay ekranları. */
export default function ManagerStack() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="employees/[id]" options={{ title: "Çalışan" }} />
      <Stack.Screen name="certificates/pending" options={{ title: "Sertifika Bekleyenler" }} />
      <Stack.Screen name="certificates/[id]" options={{ title: "Sertifika" }} />
    </Stack>
  );
}
