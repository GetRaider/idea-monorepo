import { getExperience, type ExperienceEntry } from "./experience";

/** A Home metric points at a highlight in experience.ts, so the numbers cannot drift apart. */
export type MetricRef = {
  experienceId: string;
  highlightIndex: number;
  value: string;
  label: string;
};

const roles = ["Product Engineer", "Product Manager"];

export const profile = {
  name: "Andrew Polovets",
  title: "Product Builder",
  /** Shown next to the title so it's clear I build both frontend and backend. */
  discipline: "Full-Stack Engineer",
  oneLiner:
    "Turning ambiguous problems into scalable solutions, combining hands-on engineering with deep product research and vision.",
  status: "Open to product roles",
  location: "Kraków, Poland",
  workPreference: "remote worldwide or relocation to the US",
  about: {
    summary:
      "Product-minded builder with 7 years of experience shipping data-intensive and real-time platforms at the intersection of product, data, and engineering. Focused on turning ambiguous product and technical problems into scalable solutions, with a track record of improving user workflows, engineering execution, and delivery speed.",
    motivation: [
      "I'm a hands-on product builder who enjoys turning ideas into real products — from understanding the problem to designing and building the solution.",
      "What motivates me most, though, is everything that shapes what gets built: talking to users, exploring problems, researching opportunities, challenging assumptions, bringing different perspectives together, and deciding what is worth solving.",
      "I enjoy combining product thinking with engineering: understanding the why, shaping the what, and having the technical ability to build the how.",
      "Ultimately, I want to create products that solve meaningful problems — working closely with people, taking ownership of product decisions, and staying connected to the building process.",
    ],
    /** Grouped so it reads as full-stack at a glance: frontend, backend and data. */
    stack: {
      Frontend: ["React", "Next.js", "TypeScript"],
      Backend: ["Node.js", "NestJS", "TypeScript"],
      "Data & Infra": ["PostgreSQL", "MongoDB", "Docker", "AWS", "GCP"],
    } satisfies Record<string, string[]>,
    /** Proven by Todex only: shown next to a "See Todex" link, never in Mento or Corva highlights. */
    ai: [
      "Agents and tool calling",
      "LLM integrations (OpenAI, Anthropic)",
      "RAG (pgvector)",
      "MCP",
    ],
    aiProofSlug: "todex",
    domains: [
      "AI systems",
      "Real-time systems",
      "Identity infrastructure",
      "Fintech platforms",
      "Enterprise tooling",
    ],
  },
  metrics: [
    {
      experienceId: "mento",
      highlightIndex: 2,
      value: "75%",
      label: "DAU growth and 250% more P2P transactions after co-leading Mento's first airdrop campaign with the CPO, launched to MiniPay's 4M+ users.",
    },
    {
      experienceId: "mento",
      highlightIndex: 0,
      value: "31%",
      label: "More completed transactions (8,000 → 10,500/month) after finding where users dropped off and shipping the UX fixes.",
    },
    {
      experienceId: "corva",
      highlightIndex: 0,
      value: "87%",
      label: "Growth in AI workflow adoption (15 → 28 enterprise customers) after designing and shipping AI anomaly detection for drilling data.",
    },
  ] satisfies MetricRef[],
  roles,
  lookingFor: `${new Intl.ListFormat("en", { type: "conjunction" }).format(roles)} roles.`,
  /** Closing block of every page (footer). */
  heading: {
    title: "Where I'm heading",
    body: "Roles where I own an outcome end to end: close to the users, to the people who make the decisions and to the business that pays for it.",
  },
  contact: {
    /** Set NEXT_PUBLIC_PERSONAL_WEBSITE_CONTACT_EMAIL; the email row is hidden while it is empty. */
    email: process.env.NEXT_PUBLIC_PERSONAL_WEBSITE_CONTACT_EMAIL ?? "",
    linkedin: "https://www.linkedin.com/in/andrew-polovets/",
    github: "https://github.com/GetRaider",
  },
} as const;

export type ResolvedMetric = MetricRef & {
  company: string;
  source: ExperienceEntry;
};

/** Resolves each metric against its highlight; an unverified or missing highlight drops the metric. */
export function resolveMetrics(): ResolvedMetric[] {
  return profile.metrics.flatMap((metric) => {
    const source = getExperience(metric.experienceId);
    const highlight = source.highlights[metric.highlightIndex];
    if (!highlight?.verified) return [];
    return [{ ...metric, company: source.company, source }];
  });
}
