/** "workflow": repositories and frameworks behind the products, listed in their own section. */
export type ProductTier = "featured" | "secondary" | "compact" | "workflow";

export type ProductLink = { label: string; href: string };

export type ProductMedia = {
  src: string;
  alt: string;
  width: number;
  height: number;
  title?: string;
  /** One short sentence under the screenshot. */
  caption?: string;
};

export type Product = {
  slug: string;
  name: string;
  /** One line: what it is. */
  tagline: string;
  status: string;
  /** "closed" renders the status badge muted. */
  statusTone?: "active" | "closed";
  tier: ProductTier;
  /** One or two sentences. */
  why: string;
  /** Deployed product or repository; only links that exist. Empty = no link block. */
  links: ProductLink[];
  stack: string[];
  /** Small square mark shown on cards. */
  logo?: string;
  /** Screenshots shown on the product page, in order. */
  media?: ProductMedia[];
  /** Slug of the product this one led to. */
  predecessorOf?: string;
  /** Optional "Details" block at the bottom of the product page. */
  details?: { title: string; body: string }[];
};

export const products: Product[] = [
  {
    slug: "todex",
    name: "Todex",
    tagline: "AI-native Work OS for people and agents",
    status: "Pre-launch, waitlist open",
    tier: "featured",
    why: "Research lives in one tool, decisions in another, tasks in a tracker and code in an editor, so every handoff means explaining again what to build and why. Todex keeps all of it linked for solo founders and small AI-native teams. People and agents work from the same context, and results flow back into it.",
    links: [{ label: "trytodex.com", href: "https://www.trytodex.com/" }],
    stack: [
      "Next.js",
      "NestJS",
      "PostgreSQL + pgvector",
      "MCP",
      "OpenAI and Anthropic APIs",
    ],
    logo: "/products/todex.png",
    media: [
      {
        src: "/products/todex-overview.webp",
        alt: "Todex Overview: the execution queue, inbox and next calendar block, and today's plan grouped by space against an 8-hour budget.",
        width: 1567,
        height: 858,
        title: "Overview",
        caption:
          "Today's plan across every space against an 8-hour budget, next to the queue, the inbox and the next calendar block.",
      },
      {
        src: "/products/todex-planning.webp",
        alt: "Todex Planning view: the Software Growth space board with sections and To Do, In Progress, Done and Cancelled columns.",
        width: 1567,
        height: 855,
        title: "Planning",
        caption:
          "A board per space, with sections, priorities and an estimate on every task.",
      },
      {
        src: "/products/todex-calendar.webp",
        alt: "Todex Calendar: a three-day view with time blocks per space, all-day events and due tasks.",
        width: 1567,
        height: 858,
        title: "Calendar",
        caption:
          "Time blocks per space next to the tasks that are due, planned against actual.",
      },
      {
        src: "/products/todex-execution.webp",
        alt: "Todex Execution view: suggestions, a task queue with a capacity overflow marker, and an empty session panel.",
        width: 1567,
        height: 745,
        title: "Execution",
        caption:
          "A queue checked against today's capacity that feeds a focused session.",
      },
      {
        src: "/products/todex-knowledge.webp",
        alt: "Todex Knowledge: docs grouped by space, each with its folder, linked tasks and last update.",
        width: 1567,
        height: 745,
        title: "Knowledge",
        caption:
          "Research and notes grouped by space and linked to the tasks that use them.",
      },
      {
        src: "/products/todex-goals.webp",
        alt: "Todex Goals: goals grouped by year and quarter, each with its space, status, due date and progress.",
        width: 1567,
        height: 745,
        title: "Goals",
        caption:
          "Goals by year and quarter, with status, progress and linked tasks.",
      },
      {
        src: "/products/todex-counters.webp",
        alt: "Todex Counters: habit counters grouped into sections, with a weekly strip of daily check-ins.",
        width: 1567,
        height: 745,
        title: "Counters",
        caption: "Daily check-ins on a weekly strip, grouped into sections.",
      },
    ],
  },
  {
    slug: "take-and-do",
    name: "Take & Do",
    tagline:
      "Where Todex began: tasks, calendar events and docs in one context",
    status: "Closed",
    statusTone: "closed",
    tier: "secondary",
    why: "Work slips when its context is scattered: the task is in one app, the meeting in another, the notes in a third. Take & Do linked all three in one workspace.",
    // take-and-do.vercel.app returned 404 on 2026-11-26; add the link back once the deploy is live.
    links: [],
    stack: ["Next.js", "React", "TypeScript", "PostgreSQL", "Drizzle"],
    logo: "/products/take-and-do.svg",
    predecessorOf: "todex",
    details: [
      {
        title: "Problem research",
        body: "I read long Reddit and Hacker News threads about Todoist, Things, Notion and Apple Reminders. Two complaints kept coming back: tasks and calendar events drift apart as plans change, and notes duplicate tasks.",
      },
      {
        title: "Non-goals",
        body: "Replacing an enterprise calendar or becoming a general-purpose wiki.",
      },
      {
        title: "Analytics",
        body: "Mixpanel events kept anonymous guests apart from waitlist leads, so each group had a clean funnel.",
      },
    ],
  },
  {
    slug: "devinity",
    name: "Devinity",
    tagline: "The reasons behind GitHub activity, for engineering leaders",
    status: "In development",
    tier: "compact",
    why: "GitHub shows engineering leaders what changed, but rarely why. Devinity uses AI to connect pull requests, diffs and reviews with tasks and product intent, and explains what is happening and what it is for.",
    links: [],
    stack: ["Next.js", "NestJS", "GitHub MCP"],
    logo: "/products/devinity.png",
  },
  {
    slug: "evolin",
    name: "Evolin",
    tagline: "Build a few habits at a time, until they stick",
    status: "In development",
    tier: "compact",
    why: "Most habit trackers count activity: they lean on streaks and punish missed days. Evolin limits how many habits you start, defines when each one is established, then takes it out of daily tracking.",
    links: [],
    stack: ["Expo", "React Native", "NestJS", "PostgreSQL"],
  },
  {
    slug: "tempo",
    name: "Tempo",
    tagline: "Desktop app for focus sessions and time tracking",
    logo: "/products/tempo.png",
    media: [
      {
        src: "/products/tempo-focus.webp",
        alt: "Tempo Focus screen: stopwatch and timer modes, an activity picker, a large 00:00 clock, a Start button and quick durations.",
        width: 1960,
        height: 1360,
      },
    ],
    status: "Prototype",
    tier: "compact",
    why: "I wanted to know where my work time actually goes. Tempo times focus sessions by activity, so I can see how the hours split and spend them better.",
    links: [],
    stack: ["Electron", "React", "TypeScript", "Tailwind", "SQLite"],
  },
  {
    slug: "airove",
    name: "Airove",
    tagline: "ChatGPT and Claude in one desktop workspace",
    media: [
      {
        src: "/products/airove-new-chat.webp",
        alt: "Airove new chat screen: a sidebar of Spaces and folders, and a draft form to pick ChatGPT or Claude and a Space.",
        width: 2000,
        height: 1356,
      },
    ],
    status: "In development",
    tier: "compact",
    why: "Chats with different AI providers end up scattered across apps and tabs. Airove puts ChatGPT and Claude in one desktop app, with Spaces and folders to keep them organized.",
    links: [],
    stack: ["Electron", "React", "TypeScript", "Tailwind", "SQLite"],
  },
  {
    slug: "idea-monorepo",
    name: "idea-monorepo",
    tagline: "The monorepo behind my products, run on the Agentic Development Framework",
    status: "Public repository",
    tier: "workflow",
    why: "Every product on this page lives in one pnpm and Turborepo monorepo with shared packages for UI, API models and tooling. Research, PRDs, designs and specs sit next to the code, so people and agents work from the same context.",
    links: [
      { label: "GitHub repository", href: "https://github.com/GetRaider/idea-monorepo" },
      { label: "framework.md", href: "https://github.com/GetRaider/idea-monorepo/blob/main/docs/framework.md" },
    ],
    stack: ["TypeScript", "pnpm", "Turborepo", "Next.js", "NestJS", "Electron", "Expo"],
    details: [
      {
        title: "Agentic Development Framework",
        body: "12 steps from triage to release, each with an owner, a skill, an output file and a gate. Rules, skills and hooks have one source of truth and are generated for Claude Code, Cursor and Zed.",
      },
    ],
  },
  {
    slug: "multi-automation-tests",
    name: "multi-automation-tests",
    tagline: "Multi-app test automation framework for UI and API tests",
    status: "Public repository",
    tier: "workflow",
    why: "One Playwright and TypeScript framework that tests several apps, UI and API, with smoke and regression workflows that product repositories call from their own CI. Testing is part of how I build, so it follows the same agentic workflow.",
    links: [
      { label: "GitHub repository", href: "https://github.com/GetRaider/multi-automation-tests" },
      { label: "framework.md", href: "https://github.com/GetRaider/multi-automation-tests/blob/main/docs/framework.md" },
    ],
    stack: ["TypeScript", "Playwright", "GitHub Actions", "pnpm"],
    details: [
      {
        title: "Agentic Testing Framework",
        body: "8 steps from a test plan to a merged spec. A test is done when it passes 5 times in a row and has been seen to fail when its expectation is broken on purpose.",
      },
    ],
  },
];

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function productsByTier(tier: ProductTier): Product[] {
  return products.filter((product) => product.tier === tier);
}
