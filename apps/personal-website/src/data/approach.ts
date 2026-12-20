/** Content for /approach. Every example points at a real result in experience.ts or products.ts. */

export type ApproachStep = {
  title: string;
  body: string;
  example: { source: string; text: string };
};

export const approach = {
  lead: "The same five steps, whether I'm working inside a company or on my own products. I build with my own hands and with the team around me.",
  steps: [
    {
      title: "Start from the problem, not the feature",
      body: "I look for where users drop off or where time and money leak, and I talk to the people who feel it before deciding what to build.",
      example: {
        source: "Mento",
        text: "Drop-offs in the core transaction flows led to real-time fee estimates, outcome previews and simpler confirmations. Completed transactions grew from 8,000 to 10,500 a month.",
      },
    },
    {
      title: "Align people before implementing a solution",
      body: "Most rework starts as a disagreement nobody wrote down. I put the decision, the trade-offs and the acceptance criteria in writing before the build starts.",
      example: {
        source: "Corva AI",
        text: "Engineering and design kept drifting apart, so I introduced RFCs, acceptance criteria and scoping standards. Engineering and PM adopted them, and a delivery cycle went from 5 to 4 weeks.",
      },
    },
    {
      title: "Ship the smallest slice that proves it",
      body: "One thin path through the interface, the API and the data, shipped and checked, then widened. Non-goals get written down as carefully as goals.",
      example: {
        source: "Todex",
        text: "Non-goals were set at the start: not an enterprise calendar and not a general-purpose wiki. That kept the first version focused on linking tasks, events and docs.",
      },
    },
    {
      title: "Build it myself, then make it repeatable",
      body: "I build the first version hands-on, then turn it into a standard, a shared package or a framework the whole team can use.",
      example: {
        source: "Mento",
        text: "Moving to one monorepo with shared packages and standard CI/CD cut post-release hotfixes from 6 to 3 a month.",
      },
    },
    {
      title: "Measure and close the loop",
      body: "A release is a bet. I check the number it was meant to move and take what I learn back to users, the team and the business.",
      example: {
        source: "Corva AI",
        text: "An AI-powered latency analyzer surfaced 553 data inconsistencies across 10 customer businesses, and those findings supported 3 new leads.",
      },
    },
  ] satisfies ApproachStep[],
  ai: {
    title: "Building with AI agents",
    body: "I build my own products with AI coding agents and run them like a team that needs clear inputs: research, a PRD and a spec before building any solution, short reusable rules and skills instead of long prompts, one narrow task per run, and review whose depth matches the risk of the change.",
    proofSlug: "todex",
    frameworks: [
      {
        name: "Agentic Development Framework",
        productSlug: "idea-monorepo",
        summary: "How I take work from an idea to released code with any chat AI and any coding agent.",
        status: "v0.5, in use across my product monorepo",
        points: [
          "12 steps from triage to release: research, PRD, system design, UX design, tech spec, implementation, verification, review. Each step has an owner, a skill, an output file and a gate.",
          "Files are the interface between tools: any chat AI can research and any coding agent can implement, as long as the handoff is a document in the agreed format.",
          "I decide at the gates, agents do the rest: one slice per session with fresh context, and done means verified, not \"the code looks complete\".",
          "One source of truth for rules, skills and hooks, generated for Claude Code, Cursor and Zed, plus ADRs so agents don't \"fix\" decisions that were made on purpose.",
        ],
      },
      {
        name: "Agentic Testing Framework",
        productSlug: "multi-automation-tests",
        summary: "A multi-app test automation framework for UI and API tests with Playwright and TypeScript. New tests go from a test plan to a merged spec with the same agentic workflow.",
        status: "v0, adapted from the development framework",
        points: [
          "8 steps: triage, test plan with cases, implementation, agent verification, agent review, human verification, human review and a run in its suite.",
          "A green run is not proof: a test is done when it passes 5 times in a row and has been seen to fail when its expectation is broken on purpose.",
          "Agents run test cases by hand in the real app, write a report for every run and can send results to a test management system.",
          "Smoke and regression workflows that product repositories call from their own CI.",
        ],
      },
    ] satisfies Framework[],
  },
  heading: {
    title: "Where I'm heading",
    body: "Roles where I own an outcome end to end: close to the users, to the people who make the decisions and to the business that pays for it.",
  },
};

export type Framework = {
  name: string;
  /** Product entry whose links (repository, framework doc) the card shows. */
  productSlug: string;
  summary: string;
  status: string;
  points: string[];
};
