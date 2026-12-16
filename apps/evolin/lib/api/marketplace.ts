import type {
  CopyHabitInput,
  HabitMutationResponse,
  MarketplaceHabit,
  UpdateHabitVisibilityInput,
} from "@repo/evolin-shared";

import { apiRequest } from "./client";

export function listMarketplace(): Promise<MarketplaceHabit[]> {
  return apiRequest("/v1/marketplace");
}

export function copyHabit(
  habitId: string,
  input: CopyHabitInput,
): Promise<HabitMutationResponse> {
  return apiRequest(`/v1/habits/${encodeURIComponent(habitId)}/copy`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateHabitVisibility(
  habitId: string,
  input: UpdateHabitVisibilityInput,
): Promise<void> {
  return apiRequest(`/v1/habits/${encodeURIComponent(habitId)}/visibility`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
