"use client";

import { Suspense } from "react";

import { AiSettings } from "./ai-settings";
import { CalendarModuleSettings } from "./calendar-module-settings";
import { CountersModuleSettings } from "./counters-module-settings";
import { GoogleCalendarSettings } from "./google-calendar-settings";
import { McpAccessSettings } from "./mcp-access";
import { ProfileSettings } from "./profile-settings";

export default function SettingsPage() {
  return (
    <main className="min-w-0 flex-1 px-6 pb-6 pt-3">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <ProfileSettings />
      <Suspense>
        <CalendarModuleSettings />
        <CountersModuleSettings />
        <GoogleCalendarSettings />
        <AiSettings />
        <McpAccessSettings />
      </Suspense>
    </main>
  );
}
