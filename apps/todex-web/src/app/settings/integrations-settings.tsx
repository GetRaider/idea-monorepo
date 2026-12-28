"use client";

import { useQuery } from "@tanstack/react-query";

import { CalendarIcon } from "@components/icons";
import { Button, ButtonLink } from "@components/ui";
import { todexClient } from "@lib/todex-client";

import { SettingsGroup, SettingsRow } from "./settings.ui";
import { settingsHref } from "./settings-sections";

export function IntegrationsSettings() {
  const { data: google } = useQuery({
    queryKey: ["calendar-google"],
    queryFn: () => todexClient.calendar.google.status(),
  });
  const googleRow = (
    <SettingsRow
      icon={<CalendarIcon size={15} />}
      label="Google Calendar"
      description="Events, busy time and blocks"
    >
      {google?.enabled ? (
        <span className="rounded-md bg-[#1f3a2a] px-[9px] py-[3px] text-xs text-[#8fe0a8]">
          Connected
        </span>
      ) : null}
      <ButtonLink href={settingsHref("calendar")}>
        {google?.enabled ? "Manage" : "Connect"}
      </ButtonLink>
    </SettingsRow>
  );

  return (
    <>
      {google?.enabled ? (
        <SettingsGroup title="Connected">{googleRow}</SettingsGroup>
      ) : null}
      <SettingsGroup title="Available">
        {google?.enabled ? null : googleRow}
        <SettingsRow
          label="GitHub"
          description="Link pull requests to tasks. Comes later."
        >
          <Button size="sm" variant="secondary" disabled>
            Connect
          </Button>
        </SettingsRow>
        <SettingsRow
          label="Slack"
          description="Create Inbox tasks from messages. Comes later."
        >
          <Button size="sm" variant="secondary" disabled>
            Connect
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}
