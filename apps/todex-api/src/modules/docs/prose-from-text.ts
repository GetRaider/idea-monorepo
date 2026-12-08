import type { ProseDoc, ProseNode } from "@repo/api/todex";

/**
 * Markdown (what agents and MCP clients send) to the editor's ProseMirror JSON.
 * Covers headings, lists, task lists, quotes, code, rules, tables and inline marks;
 * anything else stays as plain paragraph text.
 */
export function proseFromText(text: string): ProseDoc {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return { type: "doc", content: parseBlocks(lines) };
}

function parseBlocks(lines: string[]): ProseNode[] {
  const nodes: ProseNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    if (!line.trim()) {
      index += 1;
      continue;
    }
    const fence = line.match(/^\s*(```|~~~)\s*([\w+-]*)/);
    if (fence) {
      const body: string[] = [];
      index += 1;
      while (
        index < lines.length &&
        !lines[index]!.trim().startsWith(fence[1]!)
      ) {
        body.push(lines[index]!);
        index += 1;
      }
      index += 1;
      nodes.push({
        type: "codeBlock",
        attrs: { language: fence[2] || null },
        content: body.length ? [{ type: "text", text: body.join("\n") }] : [],
      });
      continue;
    }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      nodes.push({
        type: "heading",
        attrs: { level: headingLevel(heading[1]!.length) },
        content: parseInline(heading[2]!),
      });
      index += 1;
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      nodes.push({ type: "horizontalRule" });
      index += 1;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index]!)) {
        quoted.push(lines[index]!.replace(/^\s*>\s?/, ""));
        index += 1;
      }
      nodes.push({ type: "blockquote", content: parseBlocks(quoted) });
      continue;
    }
    if (isTableRow(line) && isTableDivider(lines[index + 1])) {
      const rows = [line];
      index += 2;
      while (index < lines.length && isTableRow(lines[index]!)) {
        rows.push(lines[index]!);
        index += 1;
      }
      nodes.push(table(rows));
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const [list, next] = parseList(lines, index);
      nodes.push(list);
      index = next;
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && isParagraphLine(lines, index)) {
      paragraph.push(lines[index]!.trim());
      index += 1;
    }
    nodes.push(paragraphNode(paragraph.join("\n")));
  }
  return nodes;
}

function parseList(lines: string[], start: number): [ProseNode, number] {
  const first = lines[start]!.match(LIST_ITEM)!;
  const indent = first[1]!.length;
  const ordered = /\d/.test(first[2]!);
  const isTask = TASK_PREFIX.test(first[3]!);
  const items: ProseNode[] = [];
  let index = start;
  while (index < lines.length) {
    const match = lines[index]!.match(LIST_ITEM);
    if (!match || match[1]!.length !== indent) break;
    if (/\d/.test(match[2]!) !== ordered) break;
    const nested: string[] = [];
    index += 1;
    while (index < lines.length) {
      const next = lines[index]!;
      const nextItem = next.match(LIST_ITEM);
      if (nextItem && nextItem[1]!.length <= indent) break;
      if (!next.trim()) {
        if (!lines[index + 1] || !/^\s+/.test(lines[index + 1]!)) break;
      } else if (!/^\s+/.test(next)) break;
      nested.push(next.slice(Math.min(indent + 2, next.search(/\S|$/))));
      index += 1;
    }
    const task = match[3]!.match(TASK_PREFIX);
    const text = task ? match[3]!.slice(task[0].length) : match[3]!;
    const content = [paragraphNode(text), ...parseBlocks(nested)];
    items.push(
      isTask
        ? {
            type: "taskItem",
            attrs: { checked: task?.[1]?.toLowerCase() === "x" },
            content,
          }
        : { type: "listItem", content },
    );
  }
  return [{ type: listType(isTask, ordered), content: items }, index];
}

/** The doc title is the page H1, so markdown # and ## both become the editor's H2. */
function headingLevel(hashes: number) {
  return Math.min(Math.max(hashes, 2), 4);
}

function listType(isTask: boolean, ordered: boolean) {
  if (isTask) return "taskList";
  return ordered ? "orderedList" : "bulletList";
}

function table(rows: string[]): ProseNode {
  return {
    type: "table",
    content: rows.map((row, rowIndex) => ({
      type: "tableRow",
      content: splitRow(row).map((cell) => ({
        type: rowIndex === 0 ? "tableHeader" : "tableCell",
        content: [paragraphNode(cell)],
      })),
    })),
  };
}

function parseInline(text: string): ProseNode[] {
  const nodes: ProseNode[] = [];
  let rest = text;
  while (rest) {
    const match = INLINE.exec(rest);
    if (!match) {
      pushText(nodes, rest, []);
      break;
    }
    if (match.index > 0) pushText(nodes, rest.slice(0, match.index), []);
    const [whole, code, bold, boldAlt, strike, italic, italicAlt, label, href] =
      match;
    if (code !== undefined) pushText(nodes, code, [{ type: "code" }]);
    else if (label !== undefined) {
      for (const node of parseInline(label)) {
        nodes.push(withMark(node, { type: "link", attrs: { href } }));
      }
    } else {
      const inner = bold ?? boldAlt ?? strike ?? italic ?? italicAlt ?? "";
      const mark = markFor(bold ?? boldAlt, strike);
      for (const node of parseInline(inner)) nodes.push(withMark(node, mark));
    }
    rest = rest.slice(match.index + whole.length);
  }
  return nodes;
}

function markFor(bold: string | undefined, strike: string | undefined) {
  if (bold !== undefined) return { type: "bold" };
  if (strike !== undefined) return { type: "strike" };
  return { type: "italic" };
}

function withMark(node: ProseNode, mark: ProseMark): ProseNode {
  if (node.type !== "text") return node;
  return { ...node, marks: [...(node.marks ?? []), mark] };
}

function pushText(nodes: ProseNode[], text: string, marks: ProseMark[]) {
  const parts = text.split("\n");
  parts.forEach((part, partIndex) => {
    if (partIndex > 0) nodes.push({ type: "hardBreak" });
    if (part)
      nodes.push(
        marks.length
          ? { type: "text", text: part, marks }
          : { type: "text", text: part },
      );
  });
}

function paragraphNode(text: string): ProseNode {
  const content = parseInline(text.trim());
  return content.length
    ? { type: "paragraph", content }
    : { type: "paragraph" };
}

function isParagraphLine(lines: string[], index: number) {
  const line = lines[index]!;
  if (!line.trim()) return false;
  if (/^\s*(```|~~~|>)/.test(line)) return false;
  if (/^\s{0,3}#{1,6}\s/.test(line)) return false;
  if (LIST_ITEM.test(line)) return false;
  if (isTableRow(line) && isTableDivider(lines[index + 1])) return false;
  return true;
}

function isTableRow(line: string) {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isTableDivider(line: string | undefined) {
  return (
    line !== undefined &&
    /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line)
  );
}

function splitRow(row: string) {
  return row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK_PREFIX = /^\[([ xX])\]\s+/;
const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*([^*\s][^*]*?)\*|(?<![\w])_([^_\s][^_]*?)_(?![\w])|\[([^\]]+)\]\(([^)\s]+)\)/;

type ProseMark = NonNullable<ProseNode["marks"]>[number];
