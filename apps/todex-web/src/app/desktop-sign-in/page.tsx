"use client";

import { useEffect, useRef, useState } from "react";
import { Spinner } from "@repo/ui";

import { Button } from "@components/ui";
import {
  AuthError,
  AuthShell,
  authButtonClassName,
} from "@components/auth-shell";
import { signIn } from "@lib/auth-client";

export default function DesktopSignInPage() {
  const startedRef = useRef(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function start() {
    setHasFailed(false);
    const state = crypto.randomUUID();
    const result = await signIn
      .social({
        provider: "google",
        callbackURL: `${window.location.origin}/desktop-handoff?state=${state}`,
        errorCallbackURL: `${window.location.origin}/sign-in/restricted`,
      })
      .catch(() => null);
    if (!result || result.error) setHasFailed(true);
  }

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void start();
  }, []);

  return (
    <AuthShell
      title="Signing in to the Todex app"
      subtitle={
        hasFailed
          ? "You come back to the app once Google has confirmed it's you."
          : "Redirecting to Google…"
      }
    >
      {hasFailed ? (
        <>
          <AuthError>Could not reach Google. Try again.</AuthError>
          <Button className={authButtonClassName} onClick={() => void start()}>
            Try again
          </Button>
        </>
      ) : (
        <Spinner className="py-2" />
      )}
    </AuthShell>
  );
}
