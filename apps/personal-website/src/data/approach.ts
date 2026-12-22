/** Content for /approach. */

export const approach = {
  lead: "Five principles that guide how I approach product development, whether I'm working within a company or building my own products. I stay close to both the people shaping the product and the work of bringing it to life.",
  steps: [
    {
      title: "Start with the problem, not the feature",
      body: "I look for unmet user needs, friction in existing experiences, and opportunities to create value. I talk to the people experiencing these problems, explore the context, and challenge assumptions before deciding what to build.",
    },
    {
      title: "Align before building",
      body: "Good solutions start with a shared understanding of the problem and the desired outcome. I bring people together, make trade-offs explicit, and document key decisions, requirements, and acceptance criteria before implementation begins.",
    },
    {
      title: "Ship the smallest meaningful slice",
      body: "I prefer small, end-to-end increments over building everything at once. Start with one complete path through the interface, API, and data — ship it, validate it, and expand based on what we learn. Clear non-goals help keep the scope focused.",
    },
    {
      title: "Stay hands-on, build through others",
      body: "I enjoy designing and building solutions myself, but I also value creating the conditions for a team to build effectively. Depending on the problem, I can contribute directly to implementation or focus on product decisions, technical direction, and coordination. What works should become repeatable through shared standards, tools, and frameworks.",
    },
    {
      title: "Measure, learn, and iterate",
      body: "A release is a bet. I define what success should look like, measure the actual outcome, and compare it with the original expectation. Then I take those learnings back to users, the team, and the next set of product decisions.",
    },
  ] satisfies ApproachStep[],
  ai: {
    title: "Building with AI agents",
    body: "I build my own products with AI coding agents and run them like a team that needs clear inputs: research, a PRD and a spec before building any solution, short reusable rules and skills instead of long prompts, one narrow task per run, and review whose depth matches the risk of the change.",
    proofSlug: "todex",
    setup: {
      intro: "Claude is the engine behind all of it. Every other tool plugs into it through MCP servers.",
      items: [
        { tool: "Claude", role: "Research, PRDs and specs in chat." },
        { tool: "Claude Code", role: "My coding agent." },
        { tool: "ZED IDE + ACP", role: "The editor where I run Claude Code through the Agent Client Protocol." },
        { tool: "MCP servers", role: "Connect Claude to my tools: Notion for planning and notes until Todex is fully released, then Todex itself." },
      ],
    },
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
};

export type Framework = {
  name: string;
  /** Product entry whose links (repository, framework doc) the card shows. */
  productSlug: string;
  summary: string;
  status: string;
  points: string[];
};

export type ApproachStep = {
  title: string;
  body: string;
};
