"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { Button, Dialog, Input } from "@repo/ui";

import { isValidEmail, sendWaitlistRequest } from "@lib/waitlist";

export function JoinWaitlistButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={className}
        onClick={() => setOpen(true)}
      >
        Join the Waitlist
      </Button>
      {open ? <WaitlistDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function WaitlistDialog({ onClose }: { onClose: () => void }) {
  const emailId = useId();
  const websiteId = useId();
  const errorId = useId();
  const [phase, setPhase] = useState<Phase>("form");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setFormError("Enter a valid email address.");
      return;
    }
    const website = String(
      new FormData(event.currentTarget).get("website") ?? "",
    );
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await sendWaitlistRequest(email, website);
      if (response.status !== 200) {
        setFormError("Could not join the waitlist. Try again later.");
        return;
      }
      setPhase("success");
    } catch {
      setFormError("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      title="Join the Waitlist"
      onClose={onClose}
      maxWidth={440}
      showCloseButton
    >
      {phase === "success" ? (
        <div className="space-y-5">
          <p
            className="text-sm leading-relaxed text-muted-foreground"
            role="status"
          >
            You&apos;re on the list. We&apos;ll email you when Todex opens.
          </p>
          <Button type="button" className="w-full" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <>
          <p className="-mt-3 text-sm leading-relaxed text-muted-foreground">
            Join the waitlist to hear when Todex opens.
          </p>
          <form
            className="mt-5 space-y-4"
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
          >
            <div
              aria-hidden="true"
              className="absolute -left-[9999px] h-px w-px overflow-hidden"
            >
              <label htmlFor={websiteId}>Website</label>
              <input
                id={websiteId}
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            <div>
              <label
                htmlFor={emailId}
                className="mb-1.5 block text-sm text-muted-foreground"
              >
                Email
              </label>
              <Input
                id={emailId}
                autoFocus
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? errorId : undefined}
              />
            </div>
            {formError ? (
              <p id={errorId} className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
            <Button type="submit" className="w-full" loading={submitting}>
              Join the Waitlist
            </Button>
          </form>
        </>
      )}
    </Dialog>
  );
}

type Phase = "form" | "success";
