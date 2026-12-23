"use client";

import { useQuery } from "@tanstack/react-query";

import { useSession } from "@lib/auth-client";
import { todexClient } from "@lib/todex-client";

import {
  SettingsGroup,
  SettingsMessage,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";

export function WorkspaceSettings() {
  const { data: session } = useSession();
  const workspaceQuery = useQuery({
    queryKey: ["workspace"],
    queryFn: () => todexClient.workspaces.list(),
    staleTime: Infinity,
  });
  const membersQuery = useQuery({
    queryKey: ["workspace-members"],
    queryFn: () => todexClient.workspaces.members(),
  });

  return (
    <>
      <SettingsGroup title="Workspace">
        <SettingsRow label="Name">
          <span className={settingsValueClassName}>
            {workspaceQuery.data?.workspace.name ??
              (workspaceQuery.isError ? "Could not load" : "Loading…")}
          </span>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Members" note="Inviting people comes later.">
        {membersQuery.isPending ? (
          <SettingsMessage>Loading…</SettingsMessage>
        ) : membersQuery.isError ? (
          <SettingsMessage>Could not load the members.</SettingsMessage>
        ) : (
          membersQuery.data.map((member) => (
            <SettingsRow key={member.id} label={member.name}>
              {member.id === session?.user.id ? (
                <span className={settingsValueClassName}>You</span>
              ) : null}
            </SettingsRow>
          ))
        )}
      </SettingsGroup>
    </>
  );
}
