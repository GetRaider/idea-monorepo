import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { startGooglePulling } from "./google-pull-poller";

function fakePage(visible = true) {
  const page = new EventTarget() as EventTarget & { visible: boolean };
  page.visible = visible;
  return page;
}

describe("startGooglePulling", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("pulls on start and every interval, refreshing only when something changed", async () => {
    const page = fakePage();
    const results = [0, 2];
    const pull = vi.fn(async () => ({ changed: results.shift() ?? 0 }));
    const onChanged = vi.fn();
    const stop = startGooglePulling({
      pull,
      onChanged,
      intervalMs: 60_000,
      page,
      isVisible: () => page.visible,
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(pull).toHaveBeenCalledTimes(1);
    expect(onChanged).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(pull).toHaveBeenCalledTimes(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
    stop();
  });

  it("skips ticks while the page is hidden and pulls when it comes back", async () => {
    const page = fakePage(false);
    const pull = vi.fn(async () => ({ changed: 0 }));
    const stop = startGooglePulling({
      pull,
      onChanged: () => undefined,
      intervalMs: 60_000,
      page,
      isVisible: () => page.visible,
    });

    await vi.advanceTimersByTimeAsync(120_000);
    expect(pull).not.toHaveBeenCalled();

    page.visible = true;
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(pull).toHaveBeenCalledTimes(1);
    stop();
  });

  it("does not overlap pulls and stops cleanly", async () => {
    const page = fakePage();
    let finish: (value: { changed: number }) => void = () => undefined;
    const pull = vi.fn(
      () => new Promise<{ changed: number }>((resolve) => (finish = resolve)),
    );
    const stop = startGooglePulling({
      pull,
      onChanged: () => undefined,
      intervalMs: 1_000,
      page,
      isVisible: () => page.visible,
    });

    await vi.advanceTimersByTimeAsync(3_000);
    page.dispatchEvent(new Event("focus"));
    expect(pull).toHaveBeenCalledTimes(1);

    finish({ changed: 0 });
    stop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(pull).toHaveBeenCalledTimes(1);
  });
});
