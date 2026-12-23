"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleCheck } from "lucide-react";

import { Button } from "@components/ui";
import { isValidEmail, sendWaitlistRequest } from "@lib/waitlist";

import {
  AuthError,
  AuthField,
  AuthShell,
  authButtonClassName,
} from "./auth-shell";

/** The waitlist step of the sign-in card, and what it says once you are on the list. */
export function WaitlistCard({ onBack }: { onBack: () => void }) {
  const emailId = useId();
  const websiteId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [joinedEmail, setJoinedEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    const website = String(
      new FormData(event.currentTarget).get("website") ?? "",
    );
    setError(null);
    setSubmitting(true);
    try {
      const response = await sendWaitlistRequest(email, website);
      if (response.status === 200) setJoinedEmail(email.trim());
      else setError("Could not join the waitlist. Try again later.");
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (joinedEmail) {
    return (
      <AuthShell
        title="You're on the list"
        icon={<CircleCheck aria-hidden />}
        subtitle={
          <span role="status">
            We will write to{" "}
            <b className="break-words font-medium text-foreground">
              {joinedEmail}
            </b>{" "}
            when your spot opens.
          </span>
        }
      >
        <Button
          autoFocus
          variant="secondary"
          className={authButtonClassName}
          onClick={onBack}
        >
          Back to sign in
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Join the waitlist"
      subtitle="Todex opens in small groups. Leave your email and we will invite you."
      back={{ onClick: onBack }}
    >
      <form
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(event) => void submit(event)}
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
        <AuthField
          autoFocus
          id={emailId}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          disabled={submitting}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
        />
        {error ? <AuthError id={errorId}>{error}</AuthError> : null}
        <Button
          type="submit"
          className={authButtonClassName}
          loading={submitting}
        >
          Join the waitlist
        </Button>
      </form>
    </AuthShell>
  );
}
