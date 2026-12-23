"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select, SelectValue, cn } from "@repo/ui";

import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Field,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TextField,
} from "@components/ui";
import { FolderIcon, RowsIcon, TemplateIcon } from "@components/icons";
import { NewButton } from "@components/new-button";
import { SegmentedControl } from "@components/segmented-control";

import { useDocs } from "./docs-provider";
import { TemplateMenu } from "./templates/template-menu";
import type { Template } from "./templates/use-templates";

/** View switch, New folder and New doc; without a Space both ask for one. */
export function KnowledgeActions({
  spaceId = null,
  folderId = null,
  hideView = false,
}: KnowledgeActionsProps) {
  const {
    state: { spaces, view, creatingDoc, creatingFolder },
    actions: { createDoc, createFolder, setView },
  } = useDocs();
  const router = useRouter();
  const [picker, setPicker] = useState<null | "doc" | "folder">(null);
  const isInbox = spaces.some((space) => space.id === spaceId && space.isInbox);

  function createDocument(targetSpaceId: string, template?: Template) {
    void createDoc({ spaceId: targetSpaceId, folderId, template });
  }

  return (
    <>
      {hideView ? null : (
        <SegmentedControl
          label="Knowledge view"
          options={VIEW_OPTIONS}
          value={view}
          onChange={setView}
        />
      )}
      {spaceId ? (
        <TemplateMenu
          label="New doc from template"
          onPick={(template) => createDocument(spaceId, template)}
        >
          <Button variant="secondary" disabled={creatingDoc}>
            <TemplateIcon size={16} />
            From template
          </Button>
        </TemplateMenu>
      ) : null}
      {isInbox ? null : (
        <Button
          variant="secondary"
          loading={creatingFolder}
          onClick={() => setPicker("folder")}
        >
          <FolderIcon size={16} />
          New folder
        </Button>
      )}
      <NewButton
        loading={creatingDoc}
        onClick={() => (spaceId ? createDocument(spaceId) : setPicker("doc"))}
      >
        New doc
      </NewButton>
      {picker ? (
        <CreateKnowledgeItemDialog
          kind={picker}
          spaces={
            picker === "folder"
              ? spaces.filter((space) => !space.isInbox)
              : spaces
          }
          spaceId={spaceId}
          onClose={() => setPicker(null)}
          onCreateDoc={(targetSpaceId) => createDocument(targetSpaceId)}
          onCreateFolder={async (targetSpaceId, name) => {
            const folder = await createFolder(name, targetSpaceId, folderId);
            // The list of all docs has no place for an empty folder.
            if (!spaceId && view === "list")
              router.push(`/knowledge/folder/${folder.id}`);
          }}
        />
      ) : null}
    </>
  );
}

export function CreateKnowledgeItemDialog({
  kind,
  title = kind === "doc" ? "New doc" : "New folder",
  spaces,
  spaceId,
  onClose,
  onCreateDoc,
  onCreateFolder,
}: {
  kind: "doc" | "folder";
  title?: string;
  spaces: { id: string; name: string }[];
  spaceId: string | null;
  onClose: () => void;
  onCreateDoc: (spaceId: string) => void;
  onCreateFolder?: (spaceId: string, name: string) => Promise<void>;
}) {
  const [selectedSpaceId, setSelectedSpaceId] = useState(spaceId ?? "");
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const needsSpace = !spaceId;
  const canSubmit =
    (!needsSpace || selectedSpaceId !== "") &&
    (kind === "doc" || name.trim().length > 0);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const targetSpaceId = spaceId ?? selectedSpaceId;
    setIsSubmitting(true);
    try {
      if (kind === "doc") {
        onCreateDoc(targetSpaceId);
      } else {
        await onCreateFolder?.(targetSpaceId, name.trim());
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        {needsSpace ? (
          <Field label="Space">
            <Select
              value={selectedSpaceId || undefined}
              onValueChange={setSelectedSpaceId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose a space" />
              </SelectTrigger>
              <SelectContent>
                {spaces.map((space) => (
                  <SelectItem key={space.id} value={space.id}>
                    {space.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {kind === "folder" ? (
          <Field label="Name">
            <TextField
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
        ) : null}
        <DialogActions>
          <DialogCancelButton />
          <Button
            type="submit"
            size="lg"
            loading={isSubmitting}
            disabled={!canSubmit}
          >
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function DocsBreadcrumb({
  crumbs,
  className,
}: {
  crumbs: DocsCrumb[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3 text-2xl font-semibold tracking-tight",
        className,
      )}
    >
      {crumbs.map((crumb, index) => (
        <span
          key={`${crumb.label}-${index}`}
          className="flex shrink-0 items-center gap-3"
        >
          {index > 0 ? (
            <span className="shrink-0 text-muted-foreground">›</span>
          ) : null}
          {crumb.href ? (
            <Link
              href={crumb.href}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              {crumb.label}
            </Link>
          ) : (
            <span className="shrink-0">{crumb.label}</span>
          )}
        </span>
      ))}
    </div>
  );
}

interface DocsCrumb {
  label: string;
  href?: string;
}

const VIEW_OPTIONS = [
  { value: "list" as const, label: "List", icon: <RowsIcon size={14} /> },
  { value: "tree" as const, label: "Tree", icon: <FolderIcon size={14} /> },
];

interface KnowledgeActionsProps {
  /** For a page without docs of its own. */
  hideView?: boolean;
  spaceId?: string | null;
  folderId?: string | null;
}
