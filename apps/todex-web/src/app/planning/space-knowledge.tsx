"use client";

import type { Space } from "@repo/api/todex";

import { docsSectionClassName } from "../knowledge/doc-collection";
import { KnowledgeActions } from "../knowledge/docs-header";
import { DocsProvider } from "../knowledge/docs-provider";
import { KnowledgeDocs } from "../knowledge/knowledge-docs";
import { SpaceHeader } from "./space-header";

export function SpaceKnowledge({ space }: { space: Space }) {
  return (
    <DocsProvider>
      <section className={docsSectionClassName()}>
        <SpaceHeader
          space={space}
          actions={<KnowledgeActions spaceId={space.id} />}
        />
        <KnowledgeDocs space={space} />
      </section>
    </DocsProvider>
  );
}
