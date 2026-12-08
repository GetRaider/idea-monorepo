import { TriangleAlert } from "lucide-react";

import { AuthShell } from "@components/auth-shell";
import { JoinWaitlistButton } from "@components/join-waitlist";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Sign up"
      subtitle={
        <>
          <TriangleAlert
            className="mr-2 inline size-4 -translate-y-px text-foreground"
            aria-hidden
          />
          Currently, only whitelisted users are allowed.
        </>
      }
      backHref="/sign-in"
    >
      <p className="text-center text-sm text-muted-foreground">
        Sign-up is disabled currently. You can only join the waitlist.
      </p>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        You are not on the list yet.
      </p>
      <JoinWaitlistButton className="mt-6 h-11 w-full" />
    </AuthShell>
  );
}
