import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  CHALLENGE_MEMBER_LIMIT,
  LIFE_AREA_NAMES,
  type MarketplaceHabit,
} from "@repo/evolin-shared";

import { Button, Card, Text, Textarea } from "@/components/ui";
import { AppShell } from "@/features/habits/app-shell";
import { formatRate, WEEKDAYS } from "@/features/habits/constants";
import { listChallenges } from "@/lib/api/challenges";
import { copyHabit, listMarketplace } from "@/lib/api/marketplace";

export default function MarketplaceScreen() {
  const marketplace = useQuery({
    queryKey: ["marketplace"],
    queryFn: listMarketplace,
  });
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);

  return (
    <AppShell current="marketplace">
      <View className="gap-4">
        <Text className="text-4xl font-bold">Marketplace</Text>
        <Text className="text-muted">
          Find a habit to try. Add your own reason before you copy it.
        </Text>
        <ChallengeList />
        <Text className="text-xl font-bold">Public habits</Text>
        {marketplace.isPending ? <Text>Loading habits…</Text> : null}
        {marketplace.isError ? (
          <View className="gap-2">
            <Text accessibilityRole="alert">Could not load Marketplace.</Text>
            <Button
              variant="outline"
              onPress={() => void marketplace.refetch()}
            >
              Retry
            </Button>
          </View>
        ) : null}
        {marketplace.data?.length === 0 ? (
          <Text className="text-muted">No public habits yet.</Text>
        ) : null}
        {marketplace.data?.map((habit) => (
          <Card key={habit.id} className="gap-2">
            <Text className="text-lg font-semibold">{habit.name}</Text>
            <Text className="text-muted">
              {habit.authorName} · {LIFE_AREA_NAMES[habit.lifeAreaId]}
            </Text>
            <Text>
              Trigger: {habit.triggerTime ? `${habit.triggerTime} · ` : null}
              {habit.trigger}
            </Text>
            <Text>Counts as done: {habit.acceptanceCriteria}</Text>
            <Text>
              {WEEKDAYS.filter((day) => habit.weekdays.includes(day.value))
                .map((day) => day.shortLabel)
                .join(", ")}{" "}
              · {habit.checkpointsPerDay} per day
            </Text>
            {habit.checkpointLabels ? (
              <Text>{habit.checkpointLabels.join(" · ")}</Text>
            ) : null}
            {habit.progress ? (
              <Text className="text-muted">
                {formatRate(habit.progress.completionRate)} ·{" "}
                {habit.progress.counts.completed} done ·{" "}
                {habit.progress.counts.failed} failed ·{" "}
                {habit.progress.counts.skipped} skipped
              </Text>
            ) : null}
            {selectedHabitId === habit.id ? (
              <CopyHabitForm
                habit={habit}
                onCancel={() => setSelectedHabitId(null)}
              />
            ) : (
              <Button
                variant="outline"
                onPress={() => setSelectedHabitId(habit.id)}
              >
                Copy habit
              </Button>
            )}
          </Card>
        ))}
      </View>
    </AppShell>
  );
}

function ChallengeList() {
  const challenges = useQuery({
    queryKey: ["challenges"],
    queryFn: listChallenges,
  });

  return (
    <View className="gap-3">
      <Text className="text-xl font-bold">Challenges</Text>
      {challenges.isPending ? <Text>Loading challenges…</Text> : null}
      {challenges.isError ? (
        <View className="gap-2">
          <Text accessibilityRole="alert">Could not load challenges.</Text>
          <Button variant="outline" onPress={() => void challenges.refetch()}>
            Retry
          </Button>
        </View>
      ) : null}
      {challenges.data?.length === 0 ? (
        <Text className="text-muted">No open challenges yet.</Text>
      ) : null}
      {challenges.data?.map((challenge) => (
        <Card key={challenge.id} className="gap-2">
          <Text className="text-lg font-semibold">{challenge.name}</Text>
          <Text className="text-muted">
            {challenge.authorName} · {challenge.memberCount} of{" "}
            {CHALLENGE_MEMBER_LIMIT} members
          </Text>
          <Link href={`/challenges/${challenge.id}`} asChild>
            <Button
              variant="outline"
              accessibilityLabel={`View ${challenge.name}`}
            >
              {challenge.myHabitId ? "View joined challenge" : "View challenge"}
            </Button>
          </Link>
        </Card>
      ))}
    </View>
  );
}

function CopyHabitForm({
  habit,
  onCancel,
}: {
  habit: MarketplaceHabit;
  onCancel: () => void;
}) {
  const [why, setWhy] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const copy = useMutation({
    mutationFn: () => copyHabit(habit.id, { why: why.trim() }),
    onSuccess: ({ habit: copiedHabit }) => {
      void queryClient.invalidateQueries({ queryKey: ["habits"] });
      onCancel();
      router.push(`/habits/${copiedHabit.id}`);
    },
  });

  return (
    <View className="gap-2">
      <Text className="font-semibold">Why do you want to try this habit?</Text>
      <Textarea
        accessibilityLabel="Your reason for this habit"
        autoFocus
        maxLength={500}
        value={why}
        onChangeText={setWhy}
      />
      {copy.error ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {copy.error.message}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          disabled={copy.isPending || !why.trim()}
          onPress={() => copy.mutate()}
        >
          {copy.isPending ? "Copying…" : "Add to backlog"}
        </Button>
        <Button variant="outline" disabled={copy.isPending} onPress={onCancel}>
          Cancel
        </Button>
      </View>
    </View>
  );
}
