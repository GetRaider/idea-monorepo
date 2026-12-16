import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Button, Input, Label, Text } from "@/components/ui";
import { ApiClientError } from "@/lib/api/client";
import { signIn, signUp } from "@/lib/api/habits";

export default function SignInScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submit = useMutation({
    mutationFn: () =>
      mode === "sign-up"
        ? signUp({ email, password, displayName })
        : signIn({ email, password }),
    onSuccess: (user) => {
      queryClient.setQueryData(["me"], user);
      router.replace("/");
    },
    onError: (error: unknown) => {
      setErrorMessage(
        error instanceof ApiClientError ? error.message : "Could not sign in.",
      );
    },
  });

  return (
    <View className="flex-1 items-center justify-center bg-background px-6">
      <View className="w-full max-w-[420px] gap-5">
        <View className="gap-1">
          <Text className="text-2xl font-semibold">Evolin</Text>
          <Text className="text-muted">
            {mode === "sign-up"
              ? "Create an account for your habits."
              : "Sign in to your habits."}
          </Text>
        </View>

        {mode === "sign-up" ? (
          <View className="gap-2">
            <Label>Name</Label>
            <Input
              autoCapitalize="words"
              value={displayName}
              onChangeText={setDisplayName}
            />
          </View>
        ) : null}

        <View className="gap-2">
          <Label>Email</Label>
          <Input
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View className="gap-2">
          <Label>Password</Label>
          <Input
            secureTextEntry
            autoComplete={
              mode === "sign-up" ? "new-password" : "current-password"
            }
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {errorMessage ? (
          <Text className="text-sm text-destructive">{errorMessage}</Text>
        ) : null}

        <Button
          disabled={submit.isPending}
          onPress={() => {
            setErrorMessage(null);
            submit.mutate();
          }}
        >
          <Text className="font-semibold text-white">
            {submitLabel(mode, submit.isPending)}
          </Text>
        </Button>

        <Pressable
          accessibilityRole="button"
          className="min-h-11 items-center justify-center"
          onPress={() => {
            setMode(mode === "sign-in" ? "sign-up" : "sign-in");
            setErrorMessage(null);
          }}
        >
          <Text className="text-sm text-muted">
            {mode === "sign-in"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function submitLabel(mode: AuthMode, isPending: boolean): string {
  if (isPending) return "Working…";
  if (mode === "sign-up") return "Create account";
  return "Sign in";
}

type AuthMode = "sign-in" | "sign-up";
