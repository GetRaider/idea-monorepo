"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GoogleCalendarIntegration } from "@repo/api/todex";

import { Button } from "@components/ui";
import { CalendarIcon } from "@components/icons";
import { linkSocial, useSession } from "@lib/auth-client";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { refreshPulledCalendar } from "../calendar/google-pull-poller";
import { SettingsRow } from "./settings.ui";
import { settingsHref } from "./settings-sections";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export function GoogleCalendarRows() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useSession();
  const statusQuery = useQuery({
    queryKey: ["calendar-google"],
    queryFn: () => todexClient.calendar.google.status(),
  });
  const google = statusQuery.data ?? null;
  const syncGoogle = useMutation({
    mutationFn: todexClient.calendar.google.sync,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["calendar-google"] }),
        refreshPulledCalendar(queryClient),
      ]);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Google Calendar sync failed",
      ),
  });
  const disconnectGoogle = useMutation({
    mutationFn: todexClient.calendar.google.disconnect,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["calendar-google"] }),
  });
  const googleFlag = searchParams.get("google");
  const googleReturnStarted = useRef(false);
  const syncGoogleRef = useRef(syncGoogle.mutateAsync);
  syncGoogleRef.current = syncGoogle.mutateAsync;

  useEffect(() => {
    if (!googleFlag || googleReturnStarted.current) return;
    googleReturnStarted.current = true;
    if (googleFlag === "error") {
      toast.error("Google did not grant calendar access. Try Connect again.");
      router.replace(settingsHref("calendar"));
      return;
    }
    if (googleFlag !== "connect") return;
    void syncGoogleRef
      .current()
      .finally(() => router.replace(settingsHref("calendar")));
  }, [googleFlag, router]);

  function connectOrSync() {
    if (!session?.user) {
      toast.error("Sign in with Google before connecting a calendar");
      window.location.assign("/sign-in");
      return;
    }
    if (google?.needsConsent || !google?.connected) {
      const origin = window.location.origin;
      void linkSocial({
        provider: "google",
        callbackURL: `${origin}${settingsHref("calendar")}&google=connect`,
        errorCallbackURL: `${origin}${settingsHref("calendar")}&google=error`,
        scopes: [CALENDAR_SCOPE],
      }).then((result) => {
        if (result.error) {
          toast.error(
            result.error.message || "Could not connect Google Calendar",
          );
          return;
        }
        if (result.data?.url) window.location.assign(result.data.url);
      });
      return;
    }
    void syncGoogle.mutateAsync();
  }

  return (
    <>
      <SettingsRow
        icon={<CalendarIcon size={15} />}
        label={statusQuery.isError ? "Could not load" : googleStatus(google)}
        description={googleDetail(google)}
      >
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={syncGoogle.isPending}
          disabled={sessionPending}
          onClick={connectOrSync}
        >
          {google?.enabled ? "Sync" : "Connect"}
        </Button>
        {google?.enabled ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={disconnectGoogle.isPending}
            onClick={() => void disconnectGoogle.mutateAsync()}
          >
            Disconnect
          </Button>
        ) : null}
      </SettingsRow>
      {google?.lastError ? (
        <p role="alert" className="px-4 py-3 text-xs text-[#f0a0a0]">
          {google.lastError}
        </p>
      ) : null}
    </>
  );
}

function googleStatus(google: GoogleCalendarIntegration | null): string {
  if (!google) return "Checking…";
  if (google.enabled) return "Connected";
  return google.connected && !google.needsConsent
    ? "Sync is off"
    : "Not connected";
}

function googleDetail(google: GoogleCalendarIntegration | null): string {
  if (google?.enabled) {
    const lastSync = google.lastSyncAt
      ? ` Last sync ${new Date(google.lastSyncAt).toLocaleString()}.`
      : "";
    return `Events you organize write back to Google; the others are read-only.${lastSync}`;
  }
  return "Connect to mirror the events you organize and see the others as read-only. Nothing is pulled or pushed until then.";
}
