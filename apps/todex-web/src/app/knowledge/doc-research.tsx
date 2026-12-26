"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import type { DocResearch } from "@repo/api/todex";

import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Field,
  TextField,
} from "@components/ui";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { ResearchLink } from "./knowledge.ui";

/** The research link of a doc with a button to set it. */
export function DocResearchValue({ docId, research }: DocResearchValueProps) {
  const [isEditing, setIsEditing] = useState(false);
  return (
    <>
      {research ? <ResearchLink research={research} /> : <span>None</span>}
      <button
        type="button"
        aria-label={research ? "Edit research" : "Add research"}
        className="-my-1 ml-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-[#1b1b1f] hover:text-foreground"
        onClick={() => setIsEditing(true)}
      >
        <Pencil className="size-3" aria-hidden />
      </button>
      {isEditing ? (
        <ResearchDialog
          docId={docId}
          research={research}
          onClose={() => setIsEditing(false)}
        />
      ) : null}
    </>
  );
}

function ResearchDialog({ docId, research, onClose }: ResearchDialogProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(research?.name ?? "");
  const [url, setUrl] = useState(research?.url ?? "");
  const save = useMutation({
    mutationFn: (next: DocResearch | null) =>
      todexClient.docs.update(docId, { research: next }),
    onSuccess: (doc) => {
      queryClient.setQueryData(["docs", docId], doc);
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
      onClose();
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not save research",
      ),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextUrl = withProtocol(url);
    const nextName = name.trim() || researchNameFromUrl(nextUrl);
    if (!nextName || !url.trim()) return;
    save.mutate({ name: nextName, url: nextUrl });
  }

  return (
    <Dialog title="Research" onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <Field label="Link" htmlFor="research-link">
          <TextField
            id="research-link"
            autoFocus
            value={url}
            placeholder="https://"
            onChange={(event) => setUrl(event.target.value)}
            onBlur={() => {
              if (name.trim() || !url.trim()) return;
              setName(researchNameFromUrl(withProtocol(url)));
            }}
          />
        </Field>
        <Field label="Name" htmlFor="research-name">
          <TextField
            id="research-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <DialogActions>
          {research ? (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto"
              disabled={save.isPending}
              onClick={() => save.mutate(null)}
            >
              Remove
            </Button>
          ) : null}
          <DialogCancelButton />
          <Button
            type="submit"
            size="lg"
            loading={save.isPending}
            disabled={!url.trim()}
          >
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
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

interface DocResearchValueProps {
  docId: string;
  research: DocResearch | null;
}

interface ResearchDialogProps extends DocResearchValueProps {
  onClose: () => void;
}
