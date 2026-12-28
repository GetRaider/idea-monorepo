import type { ProseNode } from "@repo/api/todex";

/**
 * Drops blocks an editor does not have, such as tables in a task description,
 * and keeps the text inside them.
 */
export function supportedNodes(
  nodes: ProseNode[],
  isSupported: (type: string) => boolean,
): ProseNode[] {
  return nodes.flatMap((node) => {
    const content = node.content
      ? supportedNodes(node.content, isSupported)
      : undefined;
    if (isSupported(node.type)) return [content ? { ...node, content } : node];
    if (!content || content.length === 0) return [];
    return content.some((child) => child.type === "text")
      ? [{ type: "paragraph", content }]
      : content;
  });
}
