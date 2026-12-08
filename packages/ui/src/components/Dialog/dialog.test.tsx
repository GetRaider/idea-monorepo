import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dialog, DialogCancelButton } from "./dialog";

function OpenDialog({
  onClose,
  showCloseButton = true,
}: {
  onClose: () => void;
  showCloseButton?: boolean;
}) {
  return (
    <Dialog
      title="Edit space"
      onClose={onClose}
      showCloseButton={showCloseButton}
    >
      <button type="button">One</button>
      <button type="button">Two</button>
      <DialogCancelButton />
    </Dialog>
  );
}

describe("Dialog close", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("plays the exit before telling the parent, including Cancel", () => {
    mockAnimationName("exit");
    const onClose = vi.fn();
    render(<OpenDialog onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog").getAttribute("data-state")).toBe(
      "closed",
    );

    act(() => {
      screen
        .getByRole("dialog")
        .dispatchEvent(new Event("animationend", { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from Escape on the same path", () => {
    mockAnimationName("exit");
    const onClose = vi.fn();
    render(<OpenDialog onClose={onClose} />);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    finishExit();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from the overlay on the same path", () => {
    mockAnimationName("exit");
    const onClose = vi.fn();
    render(<OpenDialog onClose={onClose} />);

    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).not.toHaveBeenCalled();
    finishExit();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes from the close button on the same path", () => {
    mockAnimationName("exit");
    const onClose = vi.fn();
    render(<OpenDialog onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
    finishExit();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes immediately when no animation runs", () => {
    mockAnimationName("none");
    const onClose = vi.fn();
    render(<OpenDialog onClose={onClose} showCloseButton={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("traps Tab while open and restores focus after the dialog unmounts", () => {
    mockAnimationName("exit");
    render(<FocusHarness />);
    const trigger = screen.getByRole("button", { name: "Trigger" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    const buttons = within(dialog).getAllByRole("button");
    const closeButton = buttons[0];
    const last = buttons[buttons.length - 1];
    expect(document.activeElement).toBe(closeButton);

    last?.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(closeButton);

    closeButton?.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(document.activeElement).toBe(last);

    finishExit();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

function FocusHarness() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Trigger
      </button>
      {isOpen ? <OpenDialog onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}

function finishExit() {
  act(() => {
    screen
      .getByRole("dialog")
      .dispatchEvent(new Event("animationend", { bubbles: true }));
  });
}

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
