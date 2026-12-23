import type { Editor, Range } from "@tiptap/core";

import { supportedNodes } from "./supported-nodes";
import type { Template } from "./use-templates";

/**
 * Puts a template at the cursor: in place of an empty line, or below the block
 * that holds the cursor. `replace` is text to drop first, such as "/case".
 */
export function insertTemplate(
  editor: Editor,
  template: Template,
  replace?: Range,
) {
  const nodes = supportedNodes(
    template.content.content ?? [],
    (type) => type in editor.schema.nodes,
  );
  if (nodes.length === 0) return;
  const chain = editor.chain().focus();
  if (replace) chain.deleteRange(replace);
  chain
    .command(({ tr, commands }) => {
      const { $from } = tr.selection;
      const isEmptyLine = $from.depth === 1 && $from.parent.content.size === 0;
      return isEmptyLine
        ? commands.insertContent(nodes)
        : commands.insertContentAt(
            $from.depth === 0 ? tr.doc.content.size : $from.after(1),
            nodes,
          );
    })
    .scrollIntoView()
    .run();
}
