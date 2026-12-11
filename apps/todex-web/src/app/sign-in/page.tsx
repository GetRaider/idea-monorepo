"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Mail, TriangleAlert } from "lucide-react";
import {
  Button,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";

import { AuthShell } from "@components/auth-shell";
import { JoinWaitlistButton } from "@components/join-waitlist";
import { signIn } from "@lib/auth-client";

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}

function SignInForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const callbackPath = next?.startsWith("/") ? next : "/overview";
  const [emailOpen, setEmailOpen] = useState(false);

  return (
    <AuthShell
      title="Login"
      subtitle={
        <>
          <TriangleAlert
            className="mr-2 inline size-4 -translate-y-px text-foreground"
            aria-hidden
          />
          Currently, only whitelisted users are allowed.
        </>
      }
    >
      <div className="space-y-3">
        <Button
          className="h-11 w-full"
          onClick={() => {
            if (navigator.userAgent.includes("Electron")) {
              window.location.assign(
                `${window.location.origin}/desktop-sign-in`,
              );
              return;
            }
            void signIn.social({
              provider: "google",
              callbackURL: `${window.location.origin}${googleCallbackPath(next)}`,
              errorCallbackURL: `${window.location.origin}/sign-in/restricted`,
            });
          }}
        >
          <GoogleMark />
          Continue with Google
        </Button>
        {emailOpen ? (
          <EmailSignIn callbackPath={callbackPath} />
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => setEmailOpen(true)}
          >
            <Mail className="size-4" aria-hidden />
            Continue with Email
          </Button>
        )}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex cursor-not-allowed">
              <span className="pointer-events-none font-semibold text-foreground underline underline-offset-2 opacity-50">
                Sign up
              </span>
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-56 text-center">
            Sign-up is disabled currently. You can only join the waitlist.
          </TooltipContent>
        </Tooltip>
      </p>
      <JoinWaitlistButton className="mt-4 h-11 w-full" />
    </AuthShell>
  );
}

function EmailSignIn({ callbackPath }: { callbackPath: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await signIn.email({ email, password });
    setPending(false);
    if (result.error) {
      setError("Invalid email or password");
      return;
    }
    window.location.assign(callbackPath);
  }

  return (
    <form className="space-y-4 pt-2" onSubmit={submit}>
      <div>
        <label
          className="mb-1 block text-sm text-muted-foreground"
          htmlFor="email"
        >
          Email
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div>
        <label
          className="mb-1 block text-sm text-muted-foreground"
          htmlFor="password"
        >
          Password
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="h-11 w-full" loading={pending}>
        Sign in
      </Button>
    </form>
  );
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

function googleCallbackPath(next: string | null): string {
  return next?.startsWith("/") ? next : "/overview";
}
