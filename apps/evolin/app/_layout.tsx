import "../global.css";

import { PortalHost } from "@rn-primitives/portal";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Redirect, Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Text } from "@/components/ui";
import { getMe } from "@/lib/api/habits";
import { queryClient } from "@/lib/query-client";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <SessionGate>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="board" options={{ headerShown: false }} />
            <Stack.Screen name="week" options={{ headerShown: false }} />
            <Stack.Screen name="marketplace" options={{ headerShown: false }} />
            <Stack.Screen
              name="challenges/[challengeId]"
              options={{ title: "Challenge" }}
            />
            <Stack.Screen name="habits/new" options={{ title: "New habit" }} />
            <Stack.Screen
              name="habits/[habitId]"
              options={{ title: "Habit" }}
            />
            <Stack.Screen
              name="habits/[habitId]/edit"
              options={{ title: "Edit habit" }}
            />
          </Stack>
        </SessionGate>
        <PortalHost />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function SessionGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const session = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    retry: false,
  });

  if (session.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text>Loading…</Text>
      </View>
    );
  }

  const signedIn = session.data != null;
  if (!signedIn && pathname !== "/sign-in") return <Redirect href="/sign-in" />;
  if (signedIn && pathname === "/sign-in") return <Redirect href="/" />;
  return children;
}
