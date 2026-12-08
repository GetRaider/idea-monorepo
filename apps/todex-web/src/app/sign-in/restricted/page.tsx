import { TriangleAlert } from "lucide-react";

import { JoinWaitlistButton } from "@components/join-waitlist";

export default function RestrictedSignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <TriangleAlert className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-base text-foreground">
          Your account is not allowed to sign in.
        </p>
        <p className="text-sm text-muted-foreground">
          You are not on the list yet.
        </p>
        <JoinWaitlistButton className="mt-3 h-11 w-full" />
      </div>
    </main>
  );
}
