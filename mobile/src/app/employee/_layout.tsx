import { Stack } from "expo-router";
import { stackScreenOptions } from "@/components/stackOptions";

/** Firma çalışanı: sekmeler + video oynatıcı ve sertifika detayı. */
export default function EmployeeStack() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="videos/[id]" options={{ title: "Eğitim" }} />
      <Stack.Screen name="certificates/[id]" options={{ title: "Sertifika" }} />
    </Stack>
  );
}
