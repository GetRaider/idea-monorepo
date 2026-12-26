import { describe, expect, it } from "vitest";
import { RelationEntityType, RelationKind } from "@repo/api/todex";

import { relationLabel } from "./task-helpers";

describe("relationLabel", () => {
  it("labels relations by direction", () => {
    const task = RelationEntityType.TASK;
    const dependsOn = { kind: RelationKind.DEPENDS_ON, entityType: task };
    expect(relationLabel({ ...dependsOn, direction: "outgoing" })).toBe(
      "Is blocked by",
    );
    expect(relationLabel({ ...dependsOn, direction: "incoming" })).toBe(
      "Blocks",
    );
    for (const direction of ["incoming", "outgoing"] as const) {
      const relatedTo = { kind: RelationKind.RELATED_TO, direction };
      expect(relationLabel({ ...relatedTo, entityType: task })).toBe(
        "Relates to",
      );
      expect(
        relationLabel({ ...relatedTo, entityType: RelationEntityType.DOC }),
      ).toBeNull();
    }
    expect(
      relationLabel({
        kind: RelationKind.REFERENCES,
        direction: "incoming",
        entityType: task,
      }),
    ).toBeNull();
  });
});
