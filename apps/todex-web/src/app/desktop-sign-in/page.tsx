"use client";

import { useEffect, useRef } from "react";

import { signIn } from "@lib/auth-client";

export default function DesktopSignInPage() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const state = crypto.randomUUID();
    void signIn.social({
      provider: "google",
      callbackURL: `${window.location.origin}/desktop-handoff?state=${state}`,
      errorCallbackURL: `${window.location.origin}/sign-in/restricted`,
    });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <p className="text-sm text-muted-foreground">Redirecting to Google…</p>
    </main>
  );
}
