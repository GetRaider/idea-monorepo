"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, TriangleAlert } from "lucide-react";
import { buttonVariants, cn } from "@repo/ui";

import { Button } from "@components/ui";
import { AuthShell, authButtonClassName } from "@components/auth-shell";
import { WaitlistCard } from "@components/waitlist-card";

export default function RestrictedSignInPage() {
  return (
    <Suspense>
      <RestrictedMessage />
    </Suspense>
  );
}

function RestrictedMessage() {
  const error = useSearchParams().get("error");
  const isBlocked = error === null || error === "access_restricted";
  const [isJoining, setIsJoining] = useState(false);

  if (isJoining) return <WaitlistCard onBack={() => setIsJoining(false)} />;

  if (!isBlocked) {
    return (
      <AuthShell
        title="Google sign-in didn't finish"
        subtitle="If you started from the desktop app, close this tab and try again from there."
        icon={<TriangleAlert aria-hidden />}
      >
        <Link
          href="/sign-in"
          className={cn(buttonVariants(), authButtonClassName)}
        >
          Try again
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="This account is not invited yet"
      subtitle="Todex is in early access. Join the waitlist, or sign in with the account that was invited."
      icon={<Lock aria-hidden />}
    >
      <Button
        className={authButtonClassName}
        onClick={() => setIsJoining(true)}
      >
        Join the waitlist
      </Button>
      <Link
        href="/sign-in"
        className={cn(
          buttonVariants({ variant: "outline" }),
          authButtonClassName,
        )}
      >
        Use another account
      </Link>
    </AuthShell>
  );
}
