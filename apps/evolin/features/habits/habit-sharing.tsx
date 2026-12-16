import { useMutation, useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";

import type { Habit, UpdateHabitVisibilityInput } from "@repo/evolin-shared";

import { Button, Card, Text } from "@/components/ui";
import { updateHabitVisibility } from "@/lib/api/marketplace";

export function HabitSharing({ habit }: { habit: Habit }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (visibility: UpdateHabitVisibilityInput) =>
      updateHabitVisibility(habit.id, visibility),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habit", habit.id] }),
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
      ]),
  });
  const isPublic = habit.definitionVisibility === "public";
  const sharesProgress = habit.progressVisibility === "public";

  return (
    <Card className="gap-3">
      <Text className="font-semibold">Sharing</Text>
      <Text>
        {isPublic
          ? "Other users can find and copy this habit in Marketplace."
          : "This habit is private. Publishing shares the setup, but not your why or check-in notes."}
      </Text>
      {isPublic ? (
        <Text>
          {sharesProgress
            ? "Completion rate and counts are public."
            : "Your progress is private."}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={update.isPending}
          onPress={() =>
            update.mutate({
              definitionVisibility: isPublic ? "private" : "public",
              progressVisibility: "private",
            })
          }
        >
          {isPublic ? "Make habit private" : "Publish habit"}
        </Button>
        {isPublic ? (
          <Button
            variant="outline"
            disabled={update.isPending}
            onPress={() =>
              update.mutate({
                definitionVisibility: "public",
                progressVisibility: sharesProgress ? "private" : "public",
              })
            }
          >
            {sharesProgress ? "Hide progress" : "Share progress"}
          </Button>
        ) : null}
      </View>
      {update.error ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {update.error.message}
        </Text>
      ) : null}
    </Card>
  );
}
