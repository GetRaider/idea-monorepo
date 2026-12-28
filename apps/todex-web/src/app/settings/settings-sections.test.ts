import { describe, expect, it } from "vitest";

import {
  SETTINGS_SECTIONS,
  settingsHref,
  settingsSection,
} from "./settings-sections";

describe("settingsSection", () => {
  it("reads the section from the address", () => {
    for (const { id } of SETTINGS_SECTIONS) {
      expect(openedBy(settingsHref(id))).toBe(id);
    }
    expect(openedBy("/settings")).toBe("account");
    expect(openedBy("/settings?section=unknown")).toBe("account");
    expect(openedBy("/settings#profile")).toBe("account");
    expect(openedBy("/settings#calendar")).toBe("calendar");
    expect(openedBy("/settings?google=connect")).toBe("calendar");
    expect(openedBy("/settings?google=error")).toBe("calendar");
  });
});

function openedBy(address: string) {
  const { searchParams, hash } = new URL(address, "https://todex.test");
  return settingsSection(searchParams, hash);
}
