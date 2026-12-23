import type { ProseDoc, ProseNode } from "./prose.ts";

/** Templates every workspace has. They are code: nobody can edit or delete them. */
export const BUILT_IN_TEMPLATES: BuiltInTemplate[] = [
  {
    id: "case-study",
    name: "Case study",
    description: "Context, problem, research, design and result blocks",
    content: prose(
      heading("Context"),
      paragraph("Product, team, my role and the time frame."),
      heading("Problem"),
      paragraph("What was broken, for whom, and how we knew."),
      heading("Research"),
      paragraph("What we learned and the one insight that changed direction."),
      heading("Design"),
      paragraph("The final solution and two key decisions."),
      heading("Result"),
      paragraph("What changed, with a number."),
    ),
  },
  {
    id: "research-note",
    name: "Research note",
    description: "Question, sources, findings and what it changes",
    content: prose(
      heading("Question"),
      paragraph("What do we need to know?"),
      heading("Sources"),
      bulletList("Source"),
      heading("Findings"),
      bulletList("Finding"),
      heading("What it changes"),
      paragraph("Decision or next step."),
    ),
  },
  {
    id: "meeting-notes",
    name: "Meeting notes",
    description: "Agenda, decisions and action items that become tasks",
    content: prose(
      heading("Agenda"),
      bulletList("Topic"),
      heading("Decisions"),
      bulletList("Decision"),
      heading("Action items"),
      checklist("Action · owner · date"),
    ),
  },
  {
    id: "weekly-review",
    name: "Weekly review",
    description: "What moved, what got stuck, focus for next week",
    content: prose(
      heading("What moved"),
      bulletList(""),
      heading("What got stuck"),
      bulletList(""),
      heading("Focus for next week"),
      checklist(""),
    ),
  },
  {
    id: "project-brief",
    name: "Project brief",
    description: "Goal, scope, constraints and success criteria",
    content: prose(
      heading("Goal"),
      paragraph("One sentence."),
      heading("Scope"),
      bulletList("In", "Out"),
      heading("Constraints"),
      bulletList(""),
      heading("Success criteria"),
      checklist(""),
    ),
  },
];

function prose(...content: ProseNode[]): ProseDoc {
  return { type: "doc", content };
}

function heading(text: string): ProseNode {
  return { type: "heading", attrs: { level: 2 }, content: textNodes(text) };
}

function paragraph(text: string): ProseNode {
  return text
    ? { type: "paragraph", content: textNodes(text) }
    : { type: "paragraph" };
}

function bulletList(...items: string[]): ProseNode {
  return {
    type: "bulletList",
    content: items.map((item) => ({
      type: "listItem",
      content: [paragraph(item)],
    })),
  };
}

function checklist(...items: string[]): ProseNode {
  return {
    type: "taskList",
    content: items.map((item) => ({
      type: "taskItem",
      attrs: { checked: false },
      content: [paragraph(item)],
    })),
  };
}

function textNodes(text: string): ProseNode[] {
  return [{ type: "text", text }];
}

export interface BuiltInTemplate {
  id: string;
  name: string;
  description: string;
  content: ProseDoc;
}
