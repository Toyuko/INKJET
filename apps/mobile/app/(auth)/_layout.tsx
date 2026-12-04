import { Stack } from "expo-router";
import { C } from "@/lib/theme";

export default function AuthLayout() {
  return <Stack screenOptions={{ headerStyle: { backgroundColor: C.dark }, headerTintColor: "#fff", headerTitle: "" }} />;
}
