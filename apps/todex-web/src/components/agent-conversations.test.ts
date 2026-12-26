import { describe, expect, it } from "vitest";

import { groupConversations } from "./agent-conversations";

const now = new Date(2026, 8, 12, 15);
const conversations = [
  chat("Old plan", new Date(2026, 8, 1, 9)),
  chat("Morning", new Date(2026, 8, 12, 8)),
  chat("Last night", new Date(2026, 8, 11, 23)),
  chat("Just now", new Date(2026, 8, 12, 14)),
];

describe("groupConversations", () => {
  it("groups by day, newest first", () => {
    expect(titles("")).toEqual([
      ["Today", "Just now", "Morning"],
      ["Yesterday", "Last night"],
      ["Earlier", "Old plan"],
    ]);
  });

  it("leaves out groups without a match", () => {
    expect(titles(" PLAN ")).toEqual([["Earlier", "Old plan"]]);
    expect(titles("nothing")).toEqual([]);
  });
});

function titles(query: string) {
  return groupConversations(conversations, query, now).map((group) => [
    group.title,
    ...group.conversations.map((conversation) => conversation.title),
  ]);
}

function chat(title: string, updatedAt: Date) {
  return { title, preview: null, updatedAt: updatedAt.toISOString() };
}
