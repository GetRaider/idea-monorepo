"use client";

import { Suspense, useId, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@repo/ui";

import { Button } from "@components/ui";
import {
  AuthError,
  AuthField,
  AuthShell,
  authButtonClassName,
} from "@components/auth-shell";
import { WaitlistCard } from "@components/waitlist-card";
import { signIn } from "@lib/auth-client";
import { nextPath } from "@lib/next-path";
import { isValidEmail } from "@lib/waitlist";

export default function SignInPage() {
  return (
    <Suspense>
      <SignInSteps />
    </Suspense>
  );
}

/** Steps are state, not routes: the query holds `next` and, for MCP clients, the OAuth request. */
function SignInSteps() {
  const callbackPath = nextPath(useSearchParams().get("next"));
  const [step, setStep] = useState<Step>("start");

  if (step === "email") {
    return (
      <EmailStep callbackPath={callbackPath} onBack={() => setStep("start")} />
    );
  }
  if (step === "waitlist") {
    return <WaitlistCard onBack={() => setStep("start")} />;
  }
  return <StartStep callbackPath={callbackPath} onStep={setStep} />;
}

function StartStep({ callbackPath, onStep }: StartStepProps) {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function continueWithGoogle() {
    if (navigator.userAgent.includes("Electron")) {
      window.location.assign(`${window.location.origin}/desktop-sign-in`);
      return;
    }
    setHasFailed(false);
    setIsRedirecting(true);
    const result = await signIn
      .social({
        provider: "google",
        callbackURL: `${window.location.origin}${callbackPath}`,
        errorCallbackURL: `${window.location.origin}/sign-in/restricted`,
      })
      .catch(() => null);
    if (result && !result.error) return;
    setIsRedirecting(false);
    setHasFailed(true);
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your workspace.">
      <p className="mb-1 flex items-center gap-2 rounded-[10px] border border-[#242428] bg-[#18181b] px-3 py-[9px] text-[12.5px] text-[#b4b4ba]">
        <Lock className="size-3.5 shrink-0 text-[#8d8d93]" aria-hidden />
        Early access: invite-only for now.
      </p>
      <Button
        className={authButtonClassName}
        loading={isRedirecting}
        onClick={() => void continueWithGoogle()}
      >
        <GoogleMark />
        Continue with Google
      </Button>
      {hasFailed ? (
        <AuthError>Could not reach Google. Try again.</AuthError>
      ) : null}
      <Button
        variant="secondary"
        className={authButtonClassName}
        onClick={() => onStep("email")}
      >
        <Mail className="size-[17px]" aria-hidden />
        Continue with email
      </Button>
      <hr className="mb-0.5 mt-1.5 border-[#222226]" />
      <p className="text-center text-[13px] text-muted-foreground">
        Don&apos;t have an account?{" "}
        <UnavailableAction reason="Sign-up is closed during early access. Join the waitlist to get an invite.">
          Sign up
        </UnavailableAction>
      </p>
      <Button
        variant="secondary"
        className={authButtonClassName}
        onClick={() => onStep("waitlist")}
      >
        Join the waitlist
      </Button>
    </AuthShell>
  );
}

function EmailStep({ callbackPath, onBack }: EmailStepProps) {
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const [error, setError] = useState<EmailError | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setError({ field: "email", message: "Enter a valid email address." });
      document.getElementById(emailId)?.focus();
      return;
    }
    if (!password) {
      setError({ field: "password", message: "Enter your password." });
      document.getElementById(passwordId)?.focus();
      return;
    }
    setError(null);
    setIsPending(true);
    const result = await signIn
      .email({ email: email.trim(), password })
      .catch(() => null);
    if (result && !result.error) {
      window.location.assign(callbackPath);
      return;
    }
    setIsPending(false);
    setError({ message: signInErrorMessage(result?.error?.status) });
  }

  const describe = (field: EmailError["field"]) => ({
    "aria-invalid": error?.field === field ? true : undefined,
    "aria-describedby": error?.field === field ? errorId : undefined,
  });

  return (
    <AuthShell
      title="Sign in with email"
      subtitle="Use the email and password of your invited account."
      back={{ onClick: onBack }}
    >
      <form
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <AuthField
          autoFocus
          id={emailId}
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          {...describe("email")}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
        />
        <AuthField
          id={passwordId}
          label="Password"
          aside={
            <UnavailableAction reason="Password reset arrives with public sign-up.">
              Forgot password?
            </UnavailableAction>
          }
          type={isPasswordShown ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Your password"
          className="pr-16"
          value={password}
          {...describe("password")}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(null);
          }}
        >
          <button
            type="button"
            aria-label={isPasswordShown ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1.5 h-[30px] rounded-lg px-2.5 text-xs text-muted-foreground outline-none hover:bg-[#1f1f23] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setIsPasswordShown((isShown) => !isShown)}
          >
            {isPasswordShown ? "Hide" : "Show"}
          </button>
        </AuthField>
        {error ? <AuthError id={errorId}>{error.message}</AuthError> : null}
        <Button
          type="submit"
          className={cn(authButtonClassName, "mt-0.5")}
          loading={isPending}
        >
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}

/** Looks like a link that is off, and says why on hover and focus. */
function UnavailableAction({ reason, children }: UnavailableActionProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-disabled
          className="cursor-not-allowed rounded text-[#6f6f76] underline decoration-[#3a3a40] underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(event) => event.preventDefault()}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-60 text-center">{reason}</TooltipContent>
    </Tooltip>
  );
}

function signInErrorMessage(status: number | undefined) {
  if (status === 401) return "Wrong email or password.";
  if (status === 403) return "This account is not invited yet.";
  if (status === 429) return "Too many attempts. Wait a minute and try again.";
  return "Could not sign in. Check your connection and try again.";
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.4A7.2 7.2 0 0 1 5 12c0-.8.1-1.6.4-2.4V6.5H1.4A12 12 0 0 0 0 12c0 1.9.5 3.8 1.4 5.5l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4C17.9 1.1 15.2 0 12 0A12 12 0 0 0 1.4 6.5l4 3.1c.9-2.8 3.5-4.8 6.6-4.8Z"
      />
    </svg>
  );
}

type Step = "start" | "email" | "waitlist";

interface StartStepProps {
  callbackPath: string;
  onStep: (step: Step) => void;
}

interface EmailStepProps {
  callbackPath: string;
  onBack: () => void;
}

interface EmailError {
  /** The field to mark; none when the pair or the request failed. */
  field?: "email" | "password";
  message: string;
}

interface UnavailableActionProps {
  reason: string;
  children: string;
}
