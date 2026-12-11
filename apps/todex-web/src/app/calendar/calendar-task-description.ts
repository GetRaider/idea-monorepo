import DOMPurify from "isomorphic-dompurify";

export function sanitizeTaskDescription(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...TASK_DESCRIPTION_TAGS],
    ALLOWED_ATTR: [...TASK_DESCRIPTION_ATTRIBUTES],
    ALLOW_DATA_ATTR: false,
  });
}

const TASK_DESCRIPTION_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "s",
  "strike",
  "u",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "a",
  "span",
  "div",
] as const;

const TASK_DESCRIPTION_ATTRIBUTES = [
  "href",
  "target",
  "rel",
  "class",
  "data-target-type",
  "data-target-id",
  "data-label",
  "data-type",
  "data-checked",
] as const;
