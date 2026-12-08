"use client";

import type { Space } from "@repo/api/todex";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui";

import { useDocs } from "./docs-provider";
import { useKnowledgeSpaceId } from "./knowledge-tree-prefs";
import { KnowledgeTreeView } from "./knowledge-tree-view";

export default function DocsPage() {
  const {
    state: { spaces },
  } = useDocs();
  const { spaceId: storedSpaceId, setSpaceId, loaded } = useKnowledgeSpaceId();
  const ordered = orderSpaces(spaces);
  const spaceId =
    ordered.find((space) => space.id === storedSpaceId)?.id ??
    ordered[0]?.id ??
    null;

  return (
    <KnowledgeTreeView
      crumbs={[{ label: "Knowledge" }]}
      spaceId={spaceId}
      ready={loaded}
      trailing={
        spaceId ? (
          <Select value={spaceId} onValueChange={setSpaceId}>
            <SelectTrigger aria-label="Space" className="h-8 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ordered.map((space) => (
                <SelectItem key={space.id} value={space.id}>
                  {space.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null
      }
    />
  );
}

/** Inbox first, then Spaces A–Z. */
function orderSpaces(spaces: Space[]) {
  return [...spaces].sort((left, right) => {
    if (left.isInbox !== right.isInbox) return left.isInbox ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
}
