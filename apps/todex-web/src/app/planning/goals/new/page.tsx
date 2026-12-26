"use client";

import { useSearchParams } from "next/navigation";

import { NewGoal } from "../new-goal";

export default function NewGoalPage() {
  const query = useSearchParams();
  const year = Number(query.get("year"));
  return (
    <NewGoal
      key={query.toString()}
      spaceId={query.get("space")}
      year={Number.isInteger(year) && year > 0 ? year : null}
    />
  );
}
