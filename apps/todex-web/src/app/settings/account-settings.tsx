"use client";

import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { SignOutIcon } from "@components/icons";
import { ImageUpload } from "@components/image-upload";
import { Button, TypeToConfirmDialog } from "@components/ui";
import { UserAvatar } from "@components/user-avatar";
import {
  deleteAccount,
  leaveTodex,
  updateProfile,
  useSession,
} from "@lib/auth-client";
import { toast } from "@lib/toast";

import { SavedTextInput } from "./saved-text-input";
import {
  SettingsGroup,
  SettingsRow,
  settingsValueClassName,
} from "./settings.ui";

export function AccountSettings() {
  const { data: session } = useSession();
  const nameId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const user = session?.user;
  const rename = useMutation({
    mutationFn: (name: string) => updateProfile({ name }),
    onSuccess: () => toast.success("Name saved"),
    onError: (error) => toast.error(error.message),
  });
  const leave = useMutation({ mutationFn: leaveTodex });

  return (
    <>
      <SettingsGroup title="Profile">
        <SettingsRow label="Name" labelFor={nameId}>
          <SavedTextInput
            id={nameId}
            value={rename.isPending ? rename.variables : (user?.name ?? "")}
            maxLength={MAX_NAME_LENGTH}
            disabled={!user || rename.isPending}
            autoComplete="name"
            onSave={rename.mutate}
          />
        </SettingsRow>
        <SettingsRow
          label="Email"
          description="You sign in with this email. It can’t be changed here."
        >
          <span className={`${settingsValueClassName} truncate`}>
            {user?.email}
          </span>
        </SettingsRow>
        {user ? (
          <SettingsRow label="Photo">
            <UserAvatar name={user.name} image={user.image} size={28} />
            <ImageUpload
              noun="Photo"
              hasImage={Boolean(user.image)}
              onSave={(image) => updateProfile({ image })}
            />
          </SettingsRow>
        ) : null}
      </SettingsGroup>
      <SettingsGroup title="Session">
        <SettingsRow
          label="Sign out"
          description="Signs you out on this device."
        >
          <Button
            size="sm"
            variant="secondary"
            loading={leave.isPending}
            onClick={() => leave.mutate()}
          >
            <SignOutIcon size={14} />
            Sign out
          </Button>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Danger zone">
        <SettingsRow
          label="Delete account"
          description="Deletes your account and every workspace you own. This can’t be undone."
        >
          <Button
            size="sm"
            variant="danger"
            disabled={!user}
            onClick={() => setIsDeleting(true)}
          >
            Delete account
          </Button>
        </SettingsRow>
      </SettingsGroup>
      {isDeleting && user ? (
        <TypeToConfirmDialog
          title="Delete your account?"
          description="This deletes your account and every workspace you own, with all Spaces, tasks, docs, goals and counters in them. This can’t be undone."
          phrase={user.email}
          confirmLabel="Delete account"
          onConfirm={deleteAccount}
          onClose={() => setIsDeleting(false)}
        />
      ) : null}
    </>
  );
}

const MAX_NAME_LENGTH = 100;
