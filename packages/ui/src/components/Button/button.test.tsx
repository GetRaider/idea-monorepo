import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Button } from "./Button.component";

afterEach(() => cleanup());

describe("Button loading", () => {
  it("keeps the label in the layout and marks the button busy", () => {
    const view = render(<Button loading>Save</Button>);
    const button = view.getByRole("button");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(true);
    expect(button.textContent).toContain("Save");
  });
});
