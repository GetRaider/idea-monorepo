import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Spinner } from "./Spinner";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Spinner delay", () => {
  it("renders immediately when delay is 0", () => {
    const view = render(<Spinner />);
    expect(view.container.querySelector(".animate-spin")).not.toBeNull();
  });

  it("stays hidden until the delay elapses", () => {
    vi.useFakeTimers();
    const view = render(<Spinner delay={150} />);
    expect(view.container.querySelector(".animate-spin")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(149);
    });
    expect(view.container.querySelector(".animate-spin")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(view.container.querySelector(".animate-spin")).not.toBeNull();
  });
});
