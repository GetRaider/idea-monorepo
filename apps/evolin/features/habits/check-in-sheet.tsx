import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Check, X } from "lucide-react-native";

import {
  LIFE_AREA_NAMES,
  SKIP_REASONS,
  type CheckInStatus,
  type Habit,
  type PutCheckInInput,
  type SkipReason,
  type TodayCheckpoint,
} from "@repo/evolin-shared";

import { Button, Text, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";

import { SKIP_REASON_LABELS } from "./constants";
import { Mark } from "./marks";

export function CheckInSheet({
  habit,
  checkpoint,
  isPending,
  error,
  onClose,
  onSelectCheckpoint,
  onSave,
}: CheckInSheetProps) {
  const [status, setStatus] = useState<CheckInStatus | null>(
    checkpoint.status === "open" ? null : checkpoint.status,
  );
  const [skipReason, setSkipReason] = useState<SkipReason | null>(
    checkpoint.skipReason,
  );
  const [note, setNote] = useState(checkpoint.note ?? "");
  const missingReason = status === "skipped" && !skipReason;
  const saveDisabled = isPending || status === null || missingReason;
  const actionLabel =
    status === "completed"
      ? "Mark done"
      : status === "failed"
        ? "Mark failed"
        : status === "skipped"
          ? "Save skip"
          : "Save check-in";

  function selectCheckpoint(next: TodayCheckpoint) {
    if (next.index === checkpoint.index) return;
    setStatus(next.status === "open" ? null : next.status);
    setSkipReason(next.skipReason);
    setNote(next.note ?? "");
    onSelectCheckpoint(next);
  }

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center px-4 py-4">
        <Pressable
          accessible={false}
          className="absolute inset-0 bg-black/40"
          disabled={isPending}
          onPress={onClose}
        />
        <ScrollView
          accessibilityViewIsModal
          className="w-full max-w-[520px] grow-0 rounded-3xl border border-border bg-card shadow-xl"
          contentContainerClassName="gap-4 p-4 sm:p-6"
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-2xl font-bold">Checkpoint options</Text>
              <Text className="text-sm text-muted">
                {habit.name} · {LIFE_AREA_NAMES[habit.lifeAreaId]}
              </Text>
            </View>
            <Button
              variant="ghost"
              accessibilityLabel="Close"
              className="w-11 px-0 hover:bg-background"
              disabled={isPending}
              onPress={onClose}
            >
              <X color="#5f675f" size={18} />
            </Button>
          </View>

          {habit.todayCheckpoints.length > 1 ? (
            <View className="gap-2">
              <Text className="text-sm font-semibold">Choose a checkpoint</Text>
              <View className="flex-row flex-wrap gap-2">
                {habit.todayCheckpoints.map((candidate) => {
                  const selected = candidate.index === checkpoint.index;
                  return (
                    <Button
                      key={candidate.index}
                      accessibilityLabel={`Checkpoint ${candidate.label ?? candidate.index + 1}, ${candidate.status}`}
                      accessibilityState={{ selected }}
                      className={cn(
                        "max-w-full gap-2 px-3",
                        selected && "border-accent bg-[#edf6ef]",
                      )}
                      variant="outline"
                      disabled={isPending}
                      onPress={() => selectCheckpoint(candidate)}
                    >
                      <Mark kind={candidate.status} size="sm" />
                      <Text className="min-w-0 shrink text-sm font-medium">
                        {candidate.label ?? `#${candidate.index + 1}`}
                      </Text>
                    </Button>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View className="rounded-xl bg-background px-3 py-2">
            <Text>
              <Text className="font-semibold">Counts as done: </Text>
              {habit.acceptanceCriteria}
            </Text>
          </View>

          <View className="gap-2">
            <Text className="text-sm font-semibold">Set outcome</Text>
            <View className="flex-row gap-2">
              <StatusChoice
                label="Completed"
                selected={status === "completed"}
                tone="completed"
                disabled={isPending}
                onPress={() => {
                  setStatus("completed");
                  setSkipReason(null);
                }}
              />
              <StatusChoice
                label="Failed"
                selected={status === "failed"}
                tone="failed"
                disabled={isPending}
                onPress={() => {
                  setStatus("failed");
                  setSkipReason(null);
                }}
              />
              <StatusChoice
                label="Skipped"
                selected={status === "skipped"}
                tone="skipped"
                disabled={isPending}
                onPress={() => setStatus("skipped")}
              />
            </View>
          </View>

          {status === "skipped" ? (
            <View className="gap-3">
              <Text className="text-sm font-semibold">
                Skip reason{" "}
                <Text className="text-sm text-muted">(required)</Text>
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {SKIP_REASONS.map((reason) => {
                  const selected = skipReason === reason;
                  return (
                    <Pressable
                      key={reason}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      disabled={isPending}
                      className={cn(
                        "min-h-11 items-center justify-center rounded-full border px-4",
                        selected
                          ? "border-[#1f6b45] bg-[#e7f2ea]"
                          : "border-[#d9d9d4] bg-white",
                      )}
                      onPress={() => setSkipReason(reason)}
                    >
                      <Text>{SKIP_REASON_LABELS[reason]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {missingReason ? (
                <Text className="text-sm text-muted">
                  Choose a reason to save this skip.
                </Text>
              ) : null}
              <Text className="text-sm text-muted">Add a note (optional)</Text>
              <Textarea
                accessibilityLabel="Optional note"
                className="min-h-16"
                editable={!isPending}
                maxLength={500}
                placeholder="e.g. Took the day off for a trip"
                placeholderTextColor="#8b928c"
                value={note}
                onChangeText={setNote}
              />
            </View>
          ) : null}

          {error ? (
            <Text
              accessibilityRole="alert"
              className="text-sm text-destructive"
            >
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            {checkpoint.status !== "open" ? (
              <Button
                variant="ghost"
                className="mr-auto px-2"
                disabled={isPending}
                onPress={() =>
                  onSave({ status: "open", skipReason: null, note: null })
                }
              >
                <Text className="text-sm font-semibold text-muted">
                  Clear outcome
                </Text>
              </Button>
            ) : null}
            <Button variant="outline" disabled={isPending} onPress={onClose}>
              Cancel
            </Button>
            <Button
              disabled={saveDisabled}
              onPress={() => {
                if (!status || missingReason) return;
                onSave({
                  status,
                  skipReason: status === "skipped" ? skipReason : null,
                  note: status === "skipped" ? note.trim() || null : null,
                });
              }}
            >
              {isPending ? "Saving…" : actionLabel}
            </Button>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function StatusChoice({
  label,
  selected,
  tone,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  tone: "completed" | "failed" | "skipped";
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      disabled={disabled}
      className={cn(
        "min-h-[64px] flex-1 items-center justify-center gap-1 rounded-xl border focus-visible:ring-2 focus-visible:ring-accent",
        selected && tone === "skipped"
          ? "border-[#e4d3a4] bg-[#fbf6ea]"
          : "border-[#e4e4df] bg-white",
        selected && tone === "completed" ? "border-[#1f6b45] bg-[#e7f2ea]" : "",
        selected && tone === "failed" ? "border-[#e4b2aa] bg-[#fdf4f2]" : "",
      )}
      onPress={onPress}
    >
      {tone === "completed" ? <Check color="#1f6b45" size={18} /> : null}
      {tone === "failed" ? <X color="#c4544a" size={18} /> : null}
      {tone === "skipped" ? <Text className="text-[#b08a3e]">»</Text> : null}
      <Text className="text-sm font-medium">{label}</Text>
    </Pressable>
  );
}

type CheckInSheetProps = {
  habit: Habit;
  checkpoint: TodayCheckpoint;
  isPending: boolean;
  error?: string;
  onClose: () => void;
  onSelectCheckpoint: (checkpoint: TodayCheckpoint) => void;
  onSave: (input: Omit<PutCheckInInput, "timeZone">) => void;
};
