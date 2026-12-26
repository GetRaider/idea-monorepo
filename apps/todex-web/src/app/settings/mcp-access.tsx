"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@repo/ui";

import { Button, ConfirmDialog, Switch } from "@components/ui";
import { authClient } from "@lib/auth-client";
import { env } from "@lib/env";
import { toast } from "@lib/toast";

import {
  SettingsAddRow,
  SettingsGroup,
  SettingsInput,
  SettingsMessage,
  SettingsRow,
} from "./settings.ui";

export function McpAccessGroup() {
  const queryClient = useQueryClient();
  const id = useId();
  const [isCreating, setIsCreating] = useState(false);
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [name, setName] = useState("");
  const [write, setWrite] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const tokens = useQuery({
    queryKey: ["mcp-tokens"],
    queryFn: async () => {
      const result = await authClient.apiKey.list();
      if (result.error)
        throw new Error(result.error.message ?? "Could not list tokens");
      const data = result.data;
      if (!data) return [];
      return Array.isArray(data) ? data : data.apiKeys;
    },
  });
  const createToken = useMutation({
    mutationFn: async () => {
      const response = await fetch(
        `${env.api.baseUrl}/api/auth/mcp-token/create`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim(), write }),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        key?: string;
        message?: string;
      } | null;
      const key = body?.key;
      if (!response.ok || !key) {
        throw new Error(body?.message ?? "Could not create token");
      }
      return { key };
    },
    onSuccess: async (data) => {
      setCreatedKey(data.key);
      setName("");
      setWrite(false);
      setIsCreating(false);
      await queryClient.invalidateQueries({ queryKey: ["mcp-tokens"] });
    },
  });
  const revokeToken = useMutation({
    mutationFn: async (keyId: string) => {
      const result = await authClient.apiKey.delete({ keyId });
      if (result.error)
        throw new Error(result.error.message ?? "Could not revoke token");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["mcp-tokens"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const serverUrl = `${env.api.baseUrl}/mcp`;

  return (
    <SettingsGroup
      title="MCP server"
      note="A token lets an MCP client call Todex as you."
    >
      <SettingsRow
        label="Server URL"
        description="Add it to Claude, Cursor or any MCP client."
      >
        <code className={codeClassName}>{serverUrl}</code>
        <CopyButton value={serverUrl} label="Copy the server URL" />
      </SettingsRow>
      {createdKey ? (
        <SettingsRow
          label="Your new token"
          description="Copy it now. It will not be shown again."
        >
          <code className={cn(codeClassName, "break-all")}>{createdKey}</code>
          <CopyButton value={createdKey} label="Copy the token" />
        </SettingsRow>
      ) : null}
      {tokens.isPending ? (
        <SettingsMessage>Loading tokens…</SettingsMessage>
      ) : tokens.isError ? (
        <SettingsMessage>{tokens.error.message}</SettingsMessage>
      ) : (
        tokens.data.map((token) => (
          <SettingsRow
            key={token.id}
            label={token.name ?? "Token"}
            description={[
              token.start ?? token.prefix ?? "tdx_",
              scopeLabel(token.permissions),
              token.expiresAt
                ? `expires ${new Date(token.expiresAt).toLocaleDateString()}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          >
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Revoke ${token.name ?? "token"}`}
              onClick={() =>
                setRevoking({ id: token.id, name: token.name ?? "this token" })
              }
            >
              Revoke
            </Button>
          </SettingsRow>
        ))
      )}
      {isCreating ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setCreatedKey(null);
            createToken.mutate();
          }}
        >
          <SettingsRow label="Token name" labelFor={`${id}-name`}>
            <SettingsInput
              id={`${id}-name`}
              autoFocus
              value={name}
              maxLength={32}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </SettingsRow>
          <SettingsRow
            label="Allow writes"
            labelFor={`${id}-write`}
            description="Without it the client can only read."
          >
            <Switch
              id={`${id}-write`}
              checked={write}
              onCheckedChange={setWrite}
            />
          </SettingsRow>
          <div className="flex justify-end gap-2 px-4 pb-3">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsCreating(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              loading={createToken.isPending}
              disabled={name.trim().length === 0}
            >
              Create token
            </Button>
          </div>
          {createToken.error ? (
            <p role="alert" className="px-4 pb-3 text-xs text-[#f0a0a0]">
              {createToken.error.message}
            </p>
          ) : null}
        </form>
      ) : (
        <SettingsAddRow
          onClick={() => {
            createToken.reset();
            setIsCreating(true);
          }}
        >
          Create token
        </SettingsAddRow>
      )}
      {revoking ? (
        <ConfirmDialog
          title={`Revoke ${revoking.name}?`}
          description="Clients that use it lose access at once."
          confirmLabel="Revoke"
          onClose={() => setRevoking(null)}
          onConfirm={async () => {
            await revokeToken.mutateAsync(revoking.id);
          }}
        />
      ) : null}
    </SettingsGroup>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <Button
      size="sm"
      variant="secondary"
      aria-label={label}
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => toast.success("Copied"),
          () => toast.error("Could not copy"),
        )
      }
    >
      Copy
    </Button>
  );
}

const codeClassName =
  "min-w-0 rounded-md border border-[#26262b] bg-[#0b0b0d] px-2 py-1 font-mono text-xs";

function scopeLabel(permissions: unknown): string {
  const parsed = parsePermissions(permissions);
  const actions = parsed.mcp ?? [];
  return actions.includes("write") ? "read and write" : "read";
}

function parsePermissions(value: unknown): { mcp?: string[] } {
  if (typeof value === "string") {
    try {
      return parsePermissions(JSON.parse(value));
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== "object" || !("mcp" in value)) return {};
  const actions = (value as { mcp?: unknown }).mcp;
  if (!Array.isArray(actions)) return {};
  return { mcp: actions.filter((action) => typeof action === "string") };
}
