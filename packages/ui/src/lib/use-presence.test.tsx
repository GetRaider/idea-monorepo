import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePresence } from "./use-presence";

function Probe({ onExited, exitMs }: { onExited: () => void; exitMs: number }) {
  const presence = usePresence({ onExited, exitMs });
  return (
    <div data-state={presence.state} ref={presence.ref}>
      <button type="button" onClick={presence.requestClose}>
        Close
      </button>
      <span>child</span>
    </div>
  );
}

describe("usePresence", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("calls onExited when the exit animation ends", () => {
    mockAnimationName("exit");
    const onExited = vi.fn();
    render(<Probe onExited={onExited} exitMs={200} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onExited).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button").parentElement?.getAttribute("data-state"),
    ).toBe("closed");

    act(() => {
      screen
        .getByRole("button")
        .parentElement?.dispatchEvent(
          new Event("animationend", { bubbles: true }),
        );
    });

    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it("calls onExited on the fallback timeout when no animation ends", () => {
    vi.useFakeTimers();
    mockAnimationName("exit");
    const onExited = vi.fn();
    render(<Probe onExited={onExited} exitMs={200} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(onExited).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onExited).toHaveBeenCalledTimes(1);
  });

  it("calls onExited immediately when nothing is animating", () => {
    mockAnimationName("none");
    const onExited = vi.fn();
    render(<Probe onExited={onExited} exitMs={200} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onExited).toHaveBeenCalledTimes(1);
  });
});

function mockAnimationName(animationName: string) {
  const original = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = original(element);
    return new Proxy(style, {
      get(target, property, receiver) {
        if (property === "animationName") return animationName;
        const value = Reflect.get(target, property, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  });
}
