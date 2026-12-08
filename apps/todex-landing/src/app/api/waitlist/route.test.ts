import { beforeEach, describe, expect, it, vi } from "vitest";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("@repo/api/helpers", () => ({
  httpClient: { post },
}));

import { POST } from "./route";

const webhookUrl = "https://script.google.com/macros/s/test/exec";
const webhookSecret = "test-secret";

describe("POST /api/waitlist", () => {
  beforeEach(() => {
    post.mockReset();
    process.env.WAITLIST_WEBHOOK_URL = webhookUrl;
    process.env.WAITLIST_WEBHOOK_SECRET = webhookSecret;
  });

  it("saves a valid email through the webhook", async () => {
    post.mockResolvedValue({ data: { ok: true, duplicate: false }, status: 200 });

    const response = await POST(jsonRequest({ email: "  Ada@Example.com " }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(post).toHaveBeenCalledWith({
      url: webhookUrl,
      timeout: 10000,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: { secret: webhookSecret, email: "Ada@Example.com" },
    });
  });

  it("rejects an invalid email without calling the webhook", async () => {
    const invalid = await POST(jsonRequest({ email: "not-an-email" }));
    const tooLong = await POST(jsonRequest({ email: `${"a".repeat(243)}@example.com` }));

    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ ok: false });
    expect(tooLong.status).toBe(400);
    expect(await tooLong.json()).toEqual({ ok: false });
    expect(post).not.toHaveBeenCalled();
  });

  it("accepts and drops a submission with the bot field filled", async () => {
    delete process.env.WAITLIST_WEBHOOK_URL;

    const response = await POST(jsonRequest({ email: "ada@example.com", website: "https://spam.test" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(post).not.toHaveBeenCalled();
  });

  it("returns 502 when the webhook is not configured", async () => {
    delete process.env.WAITLIST_WEBHOOK_URL;
    const missingUrl = await POST(jsonRequest({ email: "ada@example.com" }));

    process.env.WAITLIST_WEBHOOK_URL = webhookUrl;
    delete process.env.WAITLIST_WEBHOOK_SECRET;
    const missingSecret = await POST(jsonRequest({ email: "ada@example.com" }));

    expect(missingUrl.status).toBe(502);
    expect(await missingUrl.json()).toEqual({ ok: false });
    expect(missingSecret.status).toBe(502);
    expect(await missingSecret.json()).toEqual({ ok: false });
    expect(post).not.toHaveBeenCalled();
  });

  it("returns 502 when the webhook rejects the request", async () => {
    post.mockResolvedValue({ data: { ok: false, error: "unauthorized" }, status: 200 });

    const response = await POST(jsonRequest({ email: "ada@example.com" }));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false });
    expect(post).toHaveBeenCalledOnce();
  });

  it("returns 502 when the webhook answers with non-JSON", async () => {
    post.mockResolvedValue({ data: "<!DOCTYPE html><html></html>", status: 200 });

    const response = await POST(jsonRequest({ email: "ada@example.com" }));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false });
  });

  it("returns 502 when the request throws", async () => {
    post.mockRejectedValue(new Error("timeout"));

    const response = await POST(jsonRequest({ email: "ada@example.com" }));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false });
  });
});

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
