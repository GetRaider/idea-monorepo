import { describe, expect, it } from "vitest";

import { isTestEmail } from "./test-email.helper";

describe("isTestEmail", () => {
  it.each(["dev@todex.test", "dev2@TODEX.test", "someone@example.com"])(
    "accepts %s",
    (email) => expect(isTestEmail(email)).toBe(true),
  );

  it.each([
    "someone@gmail.com",
    "someone@mytest",
    "test@latest.com",
    "a@example.com.pl",
  ])("refuses %s", (email) => expect(isTestEmail(email)).toBe(false));
});
