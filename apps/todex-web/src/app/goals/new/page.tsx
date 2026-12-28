"use client";

import { useSearchParams } from "next/navigation";
import { GoalStatus } from "@repo/api/todex";

import { NewGoal } from "../new-goal";

export default function NewGoalPage() {
  const query = useSearchParams();
  const year = Number(query.get("year"));
  const status = Object.values(GoalStatus).find(
    (item) => item === query.get("status"),
  );
  return (
    <NewGoal
      key={query.toString()}
      spaceId={query.get("space")}
      year={Number.isInteger(year) && year > 0 ? year : null}
      status={status ?? GoalStatus.TODO}
    />
  );
}
