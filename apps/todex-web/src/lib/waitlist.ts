import { httpClient } from "@repo/api/helpers";

/** Trimmed, one `@`, non-empty local part, and a domain that contains a dot. */
export function isValidEmail(value: string): boolean {
  const parts = value.trim().split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts as [string, string];
  return (
    local.length > 0 &&
    domain.includes(".") &&
    !domain.startsWith(".") &&
    !domain.endsWith(".")
  );
}

export function sendWaitlistRequest(email: string, website = "") {
  return httpClient.post<WaitlistResponse>({
    url: "/api/waitlist",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: { email, website },
  });
}

type WaitlistResponse = {
  ok: boolean;
};
