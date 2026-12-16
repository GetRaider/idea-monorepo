import { Link } from "expo-router";
import { ChevronRight, Clock, Ellipsis } from "lucide-react-native";
import { Pressable, View } from "react-native";

import type { Habit, TodayCheckpoint } from "@repo/evolin-shared";

import { Button, Card, Text } from "@/components/ui";
import { cn } from "@/lib/utils";

import { SKIP_REASON_LABELS } from "./constants";
import { Mark, StreakChip } from "./marks";

export function TodayHabitCard({
  habit,
  savingCheckpoint,
  onToggle,
  onOptions,
}: TodayHabitCardProps) {
  const completed = habit.todayCheckpoints.filter(
    (checkpoint) => checkpoint.status === "completed",
  ).length;
  const allDone = completed === habit.checkpointsPerDay;
  const defaultCheckpoint =
    habit.todayCheckpoints.find((checkpoint) => checkpoint.status === "open") ??
    habit.todayCheckpoints[0];
  const isSaving = savingCheckpoint !== null;

  return (
    <Card className="gap-4 p-4 sm:p-5">
      <View className="flex-row items-start justify-between gap-2">
        <Link href={`/habits/${habit.id}`} asChild>
          <Pressable
            accessibilityRole="link"
            className="min-h-11 min-w-0 flex-1 justify-center gap-1 rounded-lg focus-visible:ring-2 focus-visible:ring-accent"
          >
            <View className="flex-row flex-wrap items-center gap-x-2">
              <Text className="text-xl font-semibold">{habit.name}</Text>
              <ChevronRight color="#65736a" size={16} />
              {habit.streak > 0 ? <StreakChip days={habit.streak} /> : null}
            </View>
            <View className="flex-row items-center gap-1.5">
              {habit.triggerTime ? <Clock color="#65736a" size={14} /> : null}
              <Text className="shrink text-sm text-muted">
                {habit.triggerTime ? `${habit.triggerTime} · ` : null}
                {habit.trigger}
              </Text>
            </View>
          </Pressable>
        </Link>
        {defaultCheckpoint ? (
          <Button
            accessibilityLabel={`Checkpoint options for ${habit.name}`}
            variant="ghost"
            className="w-11 px-0 hover:bg-background focus-visible:ring-2 focus-visible:ring-accent"
            disabled={isSaving}
            onPress={() => onOptions(habit, defaultCheckpoint)}
          >
            <Ellipsis color="#46544a" size={21} />
          </Button>
        ) : null}
      </View>

      <Text className="text-sm">
        <Text className="text-sm font-semibold">Counts as done: </Text>
        {habit.acceptanceCriteria}
      </Text>

      <View className="gap-2 border-t border-border pt-3">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-sm font-semibold">Checkpoints</Text>
          <Text
            className={cn(
              "text-sm font-semibold",
              allDone ? "text-accent" : "text-muted",
            )}
          >
            {completed} / {habit.checkpointsPerDay} done
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {habit.todayCheckpoints.map((checkpoint) => (
            <CheckpointControl
              key={checkpoint.index}
              checkpoint={checkpoint}
              habitName={habit.name}
              isSaving={isSaving}
              isTarget={
                savingCheckpoint?.habitId === habit.id &&
                savingCheckpoint.index === checkpoint.index
              }
              onToggle={() => onToggle(habit, checkpoint)}
              onOptions={() => onOptions(habit, checkpoint)}
            />
          ))}
        </View>
      </View>
    </Card>
  );
}

function CheckpointControl({
  checkpoint,
  habitName,
  isSaving,
  isTarget,
  onToggle,
  onOptions,
}: CheckpointControlProps) {
  const label = checkpoint.label ?? `#${checkpoint.index + 1}`;
  const { status, skipReason } = checkpoint;
  const action = status === "completed" ? "Undo" : "Complete";
  const description = skipReason
    ? `skipped: ${SKIP_REASON_LABELS[skipReason]}`
    : status;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${action} ${habitName}, checkpoint ${checkpoint.label ?? checkpoint.index + 1} (${description})`}
      accessibilityHint="Use checkpoint options to fail, skip, or clear"
      accessibilityState={{ busy: isTarget, disabled: isSaving }}
      disabled={isSaving}
      className={cn(
        "min-h-11 max-w-full flex-row items-center gap-2 rounded-xl border border-border px-3 py-2 focus-visible:ring-2 focus-visible:ring-accent",
        status === "completed" && "border-[#b8d5c1] bg-[#edf6ef]",
        status === "failed" && "border-[#edcdc8] bg-[#fff6f5]",
        status === "skipped" && "border-[#eadbb8] bg-[#fffaee]",
        !isSaving && "hover:border-accent active:opacity-70",
        isTarget && "opacity-60",
      )}
      onPress={onToggle}
      onLongPress={onOptions}
    >
      <Mark kind={status} size="sm" />
      <Text className="min-w-0 shrink text-sm font-medium">
        {label}
        {skipReason ? ` · ${SKIP_REASON_LABELS[skipReason]}` : ""}
      </Text>
    </Pressable>
  );
}

type TodayHabitCardProps = {
  habit: Habit;
  savingCheckpoint: { habitId: string; index: number } | null;
  onToggle: (habit: Habit, checkpoint: TodayCheckpoint) => void;
  onOptions: (habit: Habit, checkpoint: TodayCheckpoint) => void;
};

type CheckpointControlProps = {
  checkpoint: TodayCheckpoint;
  habitName: string;
  isSaving: boolean;
  isTarget: boolean;
  onToggle: () => void;
  onOptions: () => void;
};
