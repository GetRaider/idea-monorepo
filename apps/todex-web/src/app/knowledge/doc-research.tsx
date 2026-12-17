"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Pencil, X } from "lucide-react";
import type { DocResearch } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

export function DocResearchProperty({
  docId,
  research,
}: {
  docId: string;
  research: DocResearch | null;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const save = useMutation({
    mutationFn: (next: DocResearch | null) =>
      todexClient.docs.update(docId, { research: next }),
    onSuccess: (doc) => {
      queryClient.setQueryData(["docs", docId], doc);
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
      setEditing(false);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not save research",
      ),
  });

  return (
    <dl className="mb-6 flex flex-col gap-1.5 border-b border-[#222] pb-6 text-sm">
      <div className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3">
        <dt className="flex min-w-0 items-center gap-2 text-[#8a8a8a]">
          <Link2 className="size-4 shrink-0" aria-hidden />
          <span className="truncate">Research</span>
        </dt>
        <dd className="min-h-9 rounded-md border-b border-[#262626]">
          {editing ? (
            <ResearchForm
              research={research}
              pending={save.isPending}
              onCancel={() => setEditing(false)}
              onSave={(next) => save.mutate(next)}
            />
          ) : (
            <div className="flex h-9 min-w-0 items-center gap-2 px-2">
              {research ? (
                <a
                  href={research.url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate hover:underline"
                >
                  {research.name}
                </a>
              ) : (
                <span className="min-w-0 flex-1 text-muted-foreground">
                  None
                </span>
              )}
              <button
                type="button"
                aria-label={research ? "Edit research" : "Add research"}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
                onClick={() => setEditing(true)}
              >
                <Pencil className="size-3.5" aria-hidden />
              </button>
              {research ? (
                <button
                  type="button"
                  aria-label="Remove research"
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
                  onClick={() => save.mutate(null)}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              ) : null}
            </div>
          )}
        </dd>
      </div>
    </dl>
  );
}

function ResearchForm({
  research,
  pending,
  onCancel,
  onSave,
}: {
  research: DocResearch | null;
  pending: boolean;
  onCancel: () => void;
  onSave: (research: DocResearch) => void;
}) {
  const [name, setName] = useState(research?.name ?? "");
  const [url, setUrl] = useState(research?.url ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextUrl = withProtocol(url);
    const nextName = name.trim() || researchNameFromUrl(nextUrl);
    if (!nextName || !nextUrl) return;
    onSave({ name: nextName, url: nextUrl });
  }

  return (
    <form
      className="flex min-w-0 items-center gap-2 px-2 py-1"
      onSubmit={submit}
    >
      <input
        autoFocus
        value={name}
        disabled={pending}
        placeholder="Name"
        aria-label="Research name"
        className="h-7 w-36 shrink-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        onChange={(event) => setName(event.target.value)}
      />
      <input
        value={url}
        disabled={pending}
        placeholder="https://"
        aria-label="Research link"
        className="h-7 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        onChange={(event) => setUrl(event.target.value)}
        onBlur={() => {
          if (name.trim() || !url.trim()) return;
          setName(researchNameFromUrl(withProtocol(url)));
        }}
      />
      <button
        type="submit"
        disabled={pending || !url.trim()}
        className="h-7 shrink-0 rounded-md px-2 text-xs text-foreground hover:bg-surface disabled:opacity-40"
      >
        Save
      </button>
      <button
        type="button"
        className="h-7 shrink-0 rounded-md px-2 text-xs text-muted-foreground hover:bg-surface"
        onClick={onCancel}
      >
        Cancel
      </button>
    </form>
  );
}

function withProtocol(value: string) {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function researchNameFromUrl(url: string) {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split("/").filter(Boolean).at(-1);
    if (segment && segment.length > 1) {
      return decodeURIComponent(segment).replace(/[-_]+/g, " ");
    }
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
