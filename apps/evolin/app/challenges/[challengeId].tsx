import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { CHALLENGE_MEMBER_LIMIT, LIFE_AREA_NAMES } from "@repo/evolin-shared";

import { Button, Card, Text, Textarea } from "@/components/ui";
import { ConfirmDialog } from "@/features/habits";
import { formatRate, WEEKDAYS } from "@/features/habits/constants";
import {
  getChallenge,
  joinChallenge,
  leaveChallenge,
} from "@/lib/api/challenges";
import { ApiClientError } from "@/lib/api/client";

export default function ChallengeScreen() {
  const { challengeId } = useLocalSearchParams<{ challengeId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [why, setWhy] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const challengeKey = ["challenge", challengeId];
  const challengeQuery = useQuery({
    queryKey: challengeKey,
    queryFn: () => getChallenge(challengeId),
  });
  const join = useMutation({
    mutationFn: () => joinChallenge(challengeId, why.trim()),
    onSuccess: async () => {
      setWhy("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: challengeKey }),
        queryClient.invalidateQueries({ queryKey: ["challenges"] }),
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
      ]);
    },
    onError: () => void challengeQuery.refetch(),
  });
  const leave = useMutation({
    mutationFn: () => leaveChallenge(challengeId),
    onSuccess: async () => {
      const habitId = challengeQuery.data?.myHabitId;
      setConfirmLeave(false);
      await queryClient.cancelQueries({ queryKey: challengeKey });
      void queryClient.resetQueries({ queryKey: challengeKey });
      void queryClient.invalidateQueries({ queryKey: ["challenges"] });
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      if (habitId) {
        void queryClient.invalidateQueries({ queryKey: ["habit", habitId] });
        router.replace(`/habits/${habitId}`);
      } else {
        router.replace("/marketplace");
      }
    },
  });
  const challenge = challengeQuery.data;
  const missing =
    challengeQuery.error instanceof ApiClientError &&
    challengeQuery.error.statusCode === 404;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="items-center px-4 py-6"
    >
      <View className="w-full max-w-[720px] gap-4">
        <Link href="/marketplace" asChild>
          <Button variant="outline">Back to Marketplace</Button>
        </Link>
        {challengeQuery.isPending ? <Text>Loading challenge…</Text> : null}
        {challengeQuery.isError ? (
          <View className="gap-2">
            <Text accessibilityRole="alert">
              {missing
                ? "This challenge is gone."
                : "Could not load challenge."}
            </Text>
            {!missing ? (
              <Button
                variant="outline"
                onPress={() => void challengeQuery.refetch()}
              >
                Retry
              </Button>
            ) : null}
          </View>
        ) : null}
        {challenge && !challengeQuery.isError ? (
          <>
            <Text className="text-3xl font-bold">{challenge.name}</Text>
            <Text className="text-muted">
              Started by {challenge.authorName} ·{" "}
              {LIFE_AREA_NAMES[challenge.lifeAreaId]}
              {" · "}
              {challenge.memberCount} of {CHALLENGE_MEMBER_LIMIT} members
            </Text>
            <Card className="gap-2">
              <Text>
                Trigger:{" "}
                {challenge.triggerTime ? `${challenge.triggerTime} · ` : null}
                {challenge.trigger}
              </Text>
              <Text>Counts as done: {challenge.acceptanceCriteria}</Text>
              <Text>
                {WEEKDAYS.filter((day) =>
                  challenge.weekdays.includes(day.value),
                )
                  .map((day) => day.shortLabel)
                  .join(", ")}{" "}
                · {challenge.checkpointsPerDay} per day
              </Text>
              {challenge.checkpointLabels ? (
                <Text>{challenge.checkpointLabels.join(" · ")}</Text>
              ) : null}
            </Card>
            {challenge.members && challenge.myHabitId ? (
              <>
                <Text className="text-xl font-bold">Member progress</Text>
                {challenge.members.map((member, index) => (
                  <Card key={index} className="gap-1">
                    <Text className="font-semibold">
                      {member.displayName}
                      {member.isMe ? " (you)" : ""}
                    </Text>
                    <Text className="text-muted">
                      {formatRate(member.completionRate)} ·{" "}
                      {member.counts.completed} done
                      {" · "}
                      {member.counts.failed} failed · {member.counts.skipped}{" "}
                      skipped
                    </Text>
                  </Card>
                ))}
                <Link href={`/habits/${challenge.myHabitId}`} asChild>
                  <Button>Open my habit</Button>
                </Link>
                <Button
                  variant="outline"
                  disabled={leave.isPending}
                  onPress={() => setConfirmLeave(true)}
                >
                  Leave challenge
                </Button>
              </>
            ) : challenge.memberCount < CHALLENGE_MEMBER_LIMIT ? (
              <Card className="gap-3">
                <Text className="font-semibold">
                  Why do you want to try this habit?
                </Text>
                <Textarea
                  accessibilityLabel="Your reason for this habit"
                  maxLength={500}
                  value={why}
                  onChangeText={setWhy}
                />
                <Text className="text-muted">
                  Your copy starts in Backlog. Fellow members can see your
                  display name and progress totals, but not your reason,
                  individual check-ins, or notes.
                </Text>
                <Button
                  disabled={join.isPending || !why.trim()}
                  onPress={() => join.mutate()}
                >
                  {join.isPending ? "Joining…" : "Join challenge"}
                </Button>
              </Card>
            ) : (
              <Text>This challenge is full.</Text>
            )}
            {join.error || leave.error ? (
              <Text accessibilityRole="alert" className="text-destructive">
                {(join.error ?? leave.error)?.message}
              </Text>
            ) : null}
          </>
        ) : null}
        <ConfirmDialog
          title="Leave this challenge?"
          description="You’ll keep your habit and check-in history. Other members will no longer see your progress here."
          confirmLabel="Leave challenge"
          destructive
          open={confirmLeave}
          isPending={leave.isPending}
          onOpenChange={setConfirmLeave}
          onConfirm={() => leave.mutate()}
        />
      </View>
    </ScrollView>
  );
}
