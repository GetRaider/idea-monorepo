export function dayCapacity({
  totalMinutes,
  trackedMinutes,
  queuedMinutes,
}: DayCapacityInput): DayCapacity {
  const left = Math.max(0, totalMinutes - trackedMinutes);
  if (totalMinutes <= 0) return { left: 0, free: 0, over: 0 };
  return {
    left,
    free: Math.max(0, left - queuedMinutes),
    over: Math.max(0, queuedMinutes - left),
  };
}

/** Index of the first queued task that no longer fits; null when all fit. */
export function overflowIndex(estimations: number[], leftMinutes: number) {
  let total = 0;
  const index = estimations.findIndex((estimation) => {
    total += estimation;
    return total > leftMinutes;
  });
  return index < 0 ? null : index;
}

interface DayCapacityInput {
  /** 0 when no time is allocated for the day. */
  totalMinutes: number;
  trackedMinutes: number;
  queuedMinutes: number;
}

interface DayCapacity {
  left: number;
  free: number;
  over: number;
}
