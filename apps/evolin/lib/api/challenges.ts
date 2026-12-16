import type { ChallengeDetail, ChallengeSummary } from "@repo/evolin-shared";

import { apiRequest } from "./client";

export function listChallenges(): Promise<ChallengeSummary[]> {
  return apiRequest("/v1/challenges");
}

export function getChallenge(challengeId: string): Promise<ChallengeDetail> {
  return apiRequest(challengePath(challengeId));
}

export function createChallenge(habitId: string): Promise<{ id: string }> {
  return apiRequest("/v1/challenges", {
    method: "POST",
    body: JSON.stringify({ habitId }),
  });
}

export function joinChallenge(
  challengeId: string,
  why: string,
): Promise<{ habitId: string }> {
  return apiRequest(`${challengePath(challengeId)}/join`, {
    method: "POST",
    body: JSON.stringify({ why }),
  });
}

export function leaveChallenge(challengeId: string): Promise<void> {
  return apiRequest(`${challengePath(challengeId)}/membership`, {
    method: "DELETE",
  });
}

function challengePath(challengeId: string): string {
  return `/v1/challenges/${encodeURIComponent(challengeId)}`;
}
