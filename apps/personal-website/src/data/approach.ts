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
      title: "Align people before writing code",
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
        source: "Take & Do",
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
    body: "I build my own products with AI coding agents and run them like a team that needs clear inputs: research, a PRD and a spec before any code, short reusable rules and skills instead of long prompts, one narrow task per run, and review whose depth matches the risk of the change.",
    proofSlug: "todex",
  },
  heading: {
    title: "Where I'm heading",
    body: "Roles where I own an outcome end to end: close to the users, to the people who make the decisions and to the business that pays for it.",
  },
};
