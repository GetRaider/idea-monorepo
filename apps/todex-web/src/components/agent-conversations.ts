/** Chats that match the search, newest first, under the day they were last used. */
export function groupConversations<Item extends ConversationItem>(
  conversations: Item[],
  query: string,
  now: Date,
): ConversationGroup<Item>[] {
  const needle = query.trim().toLowerCase();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const groups: ConversationGroup<Item>[] = [
    { title: "Today", conversations: [] },
    { title: "Yesterday", conversations: [] },
    { title: "Earlier", conversations: [] },
  ];
  for (const conversation of conversations.toSorted((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  )) {
    const text = `${conversation.title ?? ""} ${conversation.preview ?? ""}`;
    if (!text.toLowerCase().includes(needle)) continue;
    const usedAt = new Date(conversation.updatedAt);
    const index = usedAt >= today ? 0 : usedAt >= yesterday ? 1 : 2;
    groups[index]?.conversations.push(conversation);
  }
  return groups.filter((group) => group.conversations.length > 0);
}

export interface ConversationGroup<Item> {
  title: "Today" | "Yesterday" | "Earlier";
  conversations: Item[];
}

interface ConversationItem {
  title: string | null;
  preview: string | null;
  updatedAt: string;
}
