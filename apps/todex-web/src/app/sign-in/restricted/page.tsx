"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TriangleAlert } from "lucide-react";

import { JoinWaitlistButton } from "@components/join-waitlist";

export default function RestrictedSignInPage() {
  return (
    <Suspense>
      <RestrictedMessage />
    </Suspense>
  );
}

function RestrictedMessage() {
  const error = useSearchParams().get("error");
  const blocked = error === null || error === "access_restricted";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <TriangleAlert className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-base text-foreground">
          {blocked
            ? "Your account is not allowed to sign in."
            : "Google sign-in didn't finish."}
        </p>
        <p className="text-sm text-muted-foreground">
          {blocked
            ? "You are not on the list yet."
            : "Close this tab and try again from Todex."}
        </p>
        {blocked ? <JoinWaitlistButton className="mt-3 h-11 w-full" /> : null}
      </div>
    </main>
  );
}
