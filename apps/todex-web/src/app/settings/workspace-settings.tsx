"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateWorkspaceBody } from "@repo/api/todex";

import { ImageUpload } from "@components/image-upload";
import { Button, TypeToConfirmDialog } from "@components/ui";
import { UserAvatar } from "@components/user-avatar";
import { WorkspaceLogo } from "@components/workspace-logo";
import { useSession } from "@lib/auth-client";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { workspaceQueryOptions } from "@lib/workspace-query";

import { SavedTextInput } from "./saved-text-input";
import {
  SettingsGroup,
  SettingsMessage,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";

export function WorkspaceSettings() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const nameId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const workspaceQuery = useQuery(workspaceQueryOptions);
  const membersQuery = useQuery({
    queryKey: ["workspace-members"],
    queryFn: () => todexClient.workspaces.members(),
  });
  const workspace = workspaceQuery.data?.workspace;
  const update = useMutation({
    mutationFn: (body: UpdateWorkspaceBody) =>
      todexClient.workspaces.update(body),
    onSuccess: (saved) =>
      queryClient.setQueryData(
        workspaceQueryOptions.queryKey,
        (current) => current && { ...current, workspace: saved },
      ),
  });

  if (!workspace) {
    return (
      <SettingsGroup title="Workspace">
        <SettingsMessage>
          {workspaceQuery.isError
            ? "Could not load the workspace."
            : "Loading…"}
        </SettingsMessage>
      </SettingsGroup>
    );
  }

  return (
    <>
      <SettingsGroup title="Workspace">
        <SettingsRow label="Name" labelFor={nameId}>
          <SavedTextInput
            id={nameId}
            value={workspace.name}
            maxLength={MAX_NAME_LENGTH}
            disabled={update.isPending}
            onSave={(name) =>
              update.mutate(
                { name },
                {
                  onSuccess: () => toast.success("Name saved"),
                  onError: (error) => toast.error(error.message),
                },
              )
            }
          />
        </SettingsRow>
        <SettingsRow label="Logo" description="Shown in the top-left switcher.">
          <WorkspaceLogo logo={workspace.logo} size={28} />
          <ImageUpload
            noun="Logo"
            hasImage={workspace.logo !== null}
            onSave={(logo) => update.mutateAsync({ logo })}
          />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup
        title="Members"
        note="Todex is single-user for now. Inviting people comes later."
      >
        {membersQuery.isPending ? (
          <SettingsMessage>Loading…</SettingsMessage>
        ) : membersQuery.isError ? (
          <SettingsMessage>Could not load the members.</SettingsMessage>
        ) : (
          membersQuery.data.map((member) => {
            const isYou = member.id === session?.user.id;
            return (
              <SettingsRow
                key={member.id}
                icon={
                  <UserAvatar
                    name={member.name}
                    image={isYou ? session.user.image : null}
                    size={22}
                  />
                }
                label={member.name}
                description={
                  isYou ? `Owner · ${session.user.email}` : undefined
                }
              >
                {isYou ? (
                  <span className={settingsValueClassName}>You</span>
                ) : null}
              </SettingsRow>
            );
          })
        )}
      </SettingsGroup>
      <SettingsGroup title="Danger zone">
        <SettingsRow
          label="Delete workspace"
          description="Deletes all Spaces, tasks, docs, goals and counters in it."
        >
          <Button
            size="sm"
            variant="danger"
            onClick={() => setIsDeleting(true)}
          >
            Delete workspace
          </Button>
        </SettingsRow>
      </SettingsGroup>
      {isDeleting ? (
        <TypeToConfirmDialog
          title={`Delete ${workspace.name}?`}
          description="This deletes all Spaces, tasks, docs, goals, counters and calendar blocks in it. You keep your account and start with an empty workspace. This can’t be undone."
          phrase={workspace.name}
          confirmLabel="Delete workspace"
          onConfirm={async () => {
            await todexClient.workspaces.delete();
            window.location.replace("/overview");
          }}
          onClose={() => setIsDeleting(false)}
        />
      ) : null}
    </>
  );
}

const MAX_NAME_LENGTH = 200;
