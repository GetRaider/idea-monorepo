import { getExperience, type ExperienceEntry } from "./experience";

/** A Home metric points at a highlight in experience.ts, so the numbers cannot drift apart. */
export type MetricRef = {
  experienceId: string;
  highlightIndex: number;
  value: string;
  label: string;
};

const roles = ["Product Engineer", "Product Manager", "Product Lead"];

export const profile = {
  name: "Andrew Polovets",
  title: "Product Builder",
  oneLiner:
    "My focus is where product thinking meets engineering execution: finding the problem worth solving, shipping the solution with my own hands or with the team, and measuring that it delivered.",
  status: "Open to product roles",
  location: "Kraków, Poland",
  workPreference: "remote worldwide or relocation to the US",
  about: {
    summary:
      "Product-minded builder with 7 years of experience shipping data-intensive and real-time platforms at the intersection of product, data, and engineering. Focused on turning ambiguous product and technical problems into scalable solutions, with a track record of improving user workflows, engineering execution, and delivery speed.",
    motivation: [
      "I'm a hands-on product builder: I take an idea from the first sketch to production myself.",
      "However, what I enjoy most is the work around the build: talking to users and customers, digging into research, aligning people whose interests pull in different directions, and deciding what is worth building at all. I spend more time on research and positioning and less on implementation, because a well-understood problem is much faster to build than a guessed one.",
      "That is why I'm moving toward product roles: still hands-on, with ownership of the product decisions too. I'm driven by the idea that communication is the key.",
    ],
    stack: [
      "TypeScript",
      "JavaScript",
      "Node.js",
      "NestJS",
      "Next.js",
      "React",
      "PostgreSQL",
      "MongoDB",
      "Docker",
    ],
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
      highlightIndex: 1,
      value: "60%",
      label: "Lower external API costs ($1,200 → $480/month) and 41% faster responses after unifying 8 on/off-chain data sources into one cached Analytics API.",
    },
    {
      experienceId: "mento",
      highlightIndex: 3,
      value: "50%",
      label: "Fewer post-release hotfixes (6 → 3/month) and a 40% shorter delivery cycle after leading the move to a monorepo with standardized CI/CD.",
    },
    {
      experienceId: "corva",
      highlightIndex: 3,
      value: "55–65%",
      label: "Fewer production incidents (~8–10 → ~3–4/month) after establishing pre-release gates with automated regression and smoke tests across 15 teams.",
    },
  ] satisfies MetricRef[],
  roles,
  lookingFor: `${new Intl.ListFormat("en", { type: "disjunction" }).format(roles)} roles.`,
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
