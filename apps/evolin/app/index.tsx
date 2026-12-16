import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2 } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

import {
  LIFE_AREA_IDS,
  LIFE_AREA_NAMES,
  type Habit,
  type HabitListResponse,
  type LifeArea,
  type PutCheckInInput,
  type TodayCheckpoint,
} from "@repo/evolin-shared";

import { Button, Card, Text } from "@/components/ui";
import { AppShell } from "@/features/habits/app-shell";
import { CheckInSheet } from "@/features/habits/check-in-sheet";
import { SummaryChip } from "@/features/habits/marks";
import { TodayHabitCard } from "@/features/habits/today-habit-card";
import { getRequestContext, listHabits, putCheckIn } from "@/lib/api/habits";

export default function TodayScreen() {
  const habitsQuery = useQuery({
    queryKey: ["habits"],
    queryFn: listHabits,
  });
  const [selection, setSelection] = useState<CheckInSelection | null>(null);
  const checkInMutation = useCheckInMutation(() => setSelection(null));
  const scheduledHabits =
    habitsQuery.data?.habits.filter((habit) => habit.scheduledToday) ?? [];
  const summary = summarizeToday(scheduledHabits);
  const checkpointTotal =
    summary.completed + summary.failed + summary.skipped + summary.open;
  const saving = checkInMutation.isPending
    ? checkInMutation.variables
    : undefined;
  const lifeAreas = [...(habitsQuery.data?.lifeAreas ?? [])].sort(
    (left, right) =>
      LIFE_AREA_IDS.indexOf(left.id) - LIFE_AREA_IDS.indexOf(right.id),
  );

  function setCheckpoint(
    habit: Habit,
    checkpoint: TodayCheckpoint,
    input: Omit<PutCheckInInput, "timeZone">,
  ) {
    checkInMutation.mutate({
      habitId: habit.id,
      checkpointIndex: checkpoint.index,
      ...input,
    });
  }

  return (
    <AppShell current="today">
      <Text className="text-4xl font-bold">Today</Text>
      {checkpointTotal > 0 ? (
        <Card className="mt-4 gap-3 border-[#cbded0] bg-[#edf6ef] p-4 sm:p-5">
          <View className="flex-row flex-wrap items-baseline justify-between gap-2">
            <Text className="text-lg font-semibold">Daily check-in</Text>
            <Text className="text-sm font-semibold text-accent">
              {summary.open === 0
                ? "All checkpoints logged"
                : `${summary.open} left to log`}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            <SummaryChip kind="completed" label={`${summary.completed} done`} />
            <SummaryChip kind="failed" label={`${summary.failed} failed`} />
            <SummaryChip kind="skipped" label={`${summary.skipped} skipped`} />
          </View>
          <Text className="text-sm text-muted">
            Tap to complete or undo. Use the habit’s options to fail or skip.
          </Text>
        </Card>
      ) : null}

      {habitsQuery.isPending ? (
        <View
          className="mt-6 flex-row items-center gap-3"
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator color="#1f6b45" />
          <Text className="text-muted">Loading today’s habits…</Text>
        </View>
      ) : null}

      {habitsQuery.isError ? (
        <View className="mt-6 gap-3 rounded-2xl bg-white p-4">
          <Text className="font-semibold">Could not reach Evolin API.</Text>
          <Button variant="outline" onPress={() => void habitsQuery.refetch()}>
            Retry
          </Button>
        </View>
      ) : null}
      {!selection && checkInMutation.error ? (
        <Card
          className="mt-4 gap-1 border-[#edcdc8] bg-[#fff6f5]"
          accessibilityRole="alert"
        >
          <Text className="font-semibold text-destructive">
            Check-in wasn’t saved
          </Text>
          <Text className="text-sm text-destructive">
            {checkInMutation.error.message}
          </Text>
        </Card>
      ) : null}

      {habitsQuery.data && scheduledHabits.length === 0 ? (
        <Card className="mt-6 gap-2 p-5">
          <CalendarCheck2 color="#1f6b45" size={22} />
          <Text className="text-lg font-semibold">Nothing scheduled today</Text>
          <Text className="text-muted">
            Habits you’re establishing show up on their scheduled days.
          </Text>
        </Card>
      ) : null}

      <View className="mt-6 gap-6">
        {lifeAreas.map((lifeArea) => (
          <LifeAreaGroup
            key={lifeArea.id}
            habits={scheduledHabits.filter(
              (habit) => habit.lifeAreaId === lifeArea.id,
            )}
            lifeArea={lifeArea}
            savingCheckpoint={
              saving
                ? { habitId: saving.habitId, index: saving.checkpointIndex }
                : null
            }
            onToggle={(habit, checkpoint) =>
              setCheckpoint(habit, checkpoint, {
                status:
                  checkpoint.status === "completed" ? "open" : "completed",
                skipReason: null,
                note: null,
              })
            }
            onOptions={(habit, checkpoint) => {
              checkInMutation.reset();
              setSelection({ habit, checkpoint });
            }}
          />
        ))}
      </View>

      {selection ? (
        <CheckInSheet
          checkpoint={selection.checkpoint}
          habit={selection.habit}
          isPending={checkInMutation.isPending}
          error={checkInMutation.error?.message}
          onSelectCheckpoint={(checkpoint) => {
            checkInMutation.reset();
            setSelection({ habit: selection.habit, checkpoint });
          }}
          onClose={() => {
            if (checkInMutation.isPending) return;
            checkInMutation.reset();
            setSelection(null);
          }}
          onSave={(input) =>
            setCheckpoint(selection.habit, selection.checkpoint, input)
          }
        />
      ) : null}
    </AppShell>
  );
}

function useCheckInMutation(onSaved: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckInMutationInput) =>
      putCheckIn(
        input.habitId,
        getRequestContext().date,
        input.checkpointIndex,
        input,
      ),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["habits"] });
      const previous = queryClient.getQueryData<HabitListResponse>(["habits"]);
      queryClient.setQueryData<HabitListResponse>(["habits"], (current) => {
        if (!current) return current;
        return {
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === input.habitId
              ? {
                  ...habit,
                  todayCheckpoints: habit.todayCheckpoints.map((checkpoint) =>
                    checkpoint.index === input.checkpointIndex
                      ? {
                          ...checkpoint,
                          status: input.status,
                          skipReason: input.skipReason,
                          note: input.note,
                        }
                      : checkpoint,
                  ),
                }
              : habit,
          ),
        };
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous)
        queryClient.setQueryData(["habits"], context.previous);
    },
    onSuccess: (response) => {
      queryClient.setQueryData<HabitListResponse>(["habits"], (current) => {
        if (!current) return current;
        return {
          lifeAreas: response.lifeAreas,
          habits: current.habits.map((habit) =>
            habit.id === response.habit.id ? response.habit : habit,
          ),
        };
      });
      void queryClient.invalidateQueries({ queryKey: ["week"] });
      void queryClient.invalidateQueries({
        queryKey: ["habit", response.habit.id],
      });
      if (response.habit.progressVisibility === "public") {
        void queryClient.invalidateQueries({ queryKey: ["marketplace"] });
      }
      if (response.habit.challengeId) {
        void queryClient.invalidateQueries({
          queryKey: ["challenge", response.habit.challengeId],
        });
      }
      onSaved();
    },
  });
}

function LifeAreaGroup({
  lifeArea,
  habits,
  ...actions
}: {
  lifeArea: LifeArea;
  habits: Habit[];
} & Omit<React.ComponentProps<typeof TodayHabitCard>, "habit">) {
  if (habits.length === 0) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold tracking-[1.5px] text-muted">
          {LIFE_AREA_NAMES[lifeArea.id].toUpperCase()}
        </Text>
        <Text className="text-sm text-muted">
          {lifeArea.slotsUsed} of {lifeArea.slotLimit} slots used
        </Text>
      </View>
      {habits.map((habit) => (
        <TodayHabitCard key={habit.id} habit={habit} {...actions} />
      ))}
    </View>
  );
}

function summarizeToday(habits: Habit[]) {
  const summary = { completed: 0, failed: 0, skipped: 0, open: 0 };
  for (const habit of habits) {
    for (const checkpoint of habit.todayCheckpoints)
      summary[checkpoint.status] += 1;
  }
  return summary;
}

type CheckInSelection = {
  habit: Habit;
  checkpoint: TodayCheckpoint;
};

type CheckInMutationInput = Omit<PutCheckInInput, "timeZone"> & {
  habitId: string;
  checkpointIndex: number;
};
