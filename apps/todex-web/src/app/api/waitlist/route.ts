import { httpClient } from "@repo/api/helpers";

import { isValidEmail } from "@lib/waitlist";

const webhookTimeoutMs = 10000;
const maxEmailLength = 254;

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (!body) return waitlistResponse(false, 400);
  if (typeof body.website === "string" && body.website !== "") {
    return waitlistResponse(true, 200);
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!isValidEmail(email) || email.length > maxEmailLength) {
    return waitlistResponse(false, 400);
  }

  const webhookUrl = process.env.WAITLIST_WEBHOOK_URL;
  const webhookSecret = process.env.WAITLIST_WEBHOOK_SECRET;
  if (!webhookUrl || !webhookSecret) return waitlistResponse(false, 502);

  try {
    const response = await httpClient.post<WebhookResponse>({
      url: webhookUrl,
      timeout: webhookTimeoutMs,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: { secret: webhookSecret, email },
    });
    if (response.data?.ok === true) return waitlistResponse(true, 200);
    return waitlistResponse(false, 502);
  } catch {
    return waitlistResponse(false, 502);
  }
}

async function readJsonBody(request: Request): Promise<WaitlistRequest | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as WaitlistRequest;
  } catch {
    return null;
  }
}

function waitlistResponse(ok: boolean, status: number) {
  return Response.json({ ok }, { status });
}

type WaitlistRequest = {
  email?: unknown;
  website?: unknown;
};

type WebhookResponse = {
  ok?: boolean;
};
