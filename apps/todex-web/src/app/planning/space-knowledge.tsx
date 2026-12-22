"use client";

import { useState } from "react";
import { DocType, type Space } from "@repo/api/todex";
import { Button } from "@repo/ui";

import { FolderIcon } from "@components/icons";
import { NewButton } from "@components/new-button";

import { docsSectionClassName } from "../knowledge/doc-collection";
import { CreateKnowledgeItemDialog } from "../knowledge/docs-header";
import { DocsProvider, useDocs } from "../knowledge/docs-provider";
import { KnowledgeTree } from "../knowledge/knowledge-tree-view";
import { SpaceHeader } from "./space-header";

export function SpaceKnowledge({ space }: { space: Space }) {
  return (
    <DocsProvider>
      <section className={docsSectionClassName()}>
        <SpaceHeader
          space={space}
          actions={<KnowledgeActions spaceId={space.id} />}
        />
        <KnowledgeTree spaceId={space.id} />
      </section>
    </DocsProvider>
  );
}

function KnowledgeActions({ spaceId }: { spaceId: string }) {
  const {
    state: { creatingDoc, creatingFolder },
    actions: { createDoc, createFolder },
  } = useDocs();
  const [isFolderDialogOpen, setIsFolderDialogOpen] = useState(false);

  function createDocument() {
    void createDoc(DocType.COMMON, spaceId);
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        loading={creatingFolder}
        onClick={() => setIsFolderDialogOpen(true)}
      >
        <FolderIcon size={16} />
        New folder
      </Button>
      <NewButton loading={creatingDoc} onClick={createDocument}>
        New doc
      </NewButton>
      {isFolderDialogOpen ? (
        <CreateKnowledgeItemDialog
          kind="folder"
          spaces={[]}
          spaceId={spaceId}
          onClose={() => setIsFolderDialogOpen(false)}
          onCreateDoc={createDocument}
          onCreateFolder={async (targetSpaceId, name) => {
            await createFolder(name, targetSpaceId);
          }}
        />
      ) : null}
    </>
  );
}
