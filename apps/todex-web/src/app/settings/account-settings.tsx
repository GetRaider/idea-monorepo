"use client";

import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@repo/ui";

import { authClient, leaveTodex, useSession } from "@lib/auth-client";
import { toast } from "@lib/toast";

import {
  SettingsGroup,
  SettingsInput,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";

export function AccountSettings() {
  const { data: session } = useSession();
  const nameId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const savedName = session?.user.name ?? "";
  const rename = useMutation({
    mutationFn: async (name: string) => {
      const result = await authClient.updateUser({ name });
      if (result.error) {
        throw new Error(result.error.message ?? "Could not change the name");
      }
    },
    onSuccess: () => {
      setDraft(null);
      toast.success("Name saved");
    },
    onError: (error) => toast.error(error.message),
  });
  const leave = useMutation({ mutationFn: leaveTodex });

  function saveName() {
    const name = draft?.trim();
    if (!name || name === savedName) {
      setDraft(null);
      return;
    }
    rename.mutate(name);
  }

  return (
    <>
      <SettingsGroup title="Profile">
        <SettingsRow label="Name" labelFor={nameId}>
          <SettingsInput
            id={nameId}
            value={draft ?? savedName}
            maxLength={MAX_NAME_LENGTH}
            disabled={!session || rename.isPending}
            autoComplete="name"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={saveName}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        </SettingsRow>
        <SettingsRow
          label="Email"
          description="You sign in with this email. It can’t be changed here."
        >
          <span className={`${settingsValueClassName} truncate`}>
            {session?.user.email}
          </span>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Session">
        <SettingsRow
          label="Sign out"
          description="Signs you out on this device."
        >
          <Button
            size="sm"
            variant="outline"
            loading={leave.isPending}
            onClick={() => leave.mutate()}
          >
            Sign out
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}

const MAX_NAME_LENGTH = 100;
