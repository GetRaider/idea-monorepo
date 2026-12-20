import { getExperience, type ExperienceEntry } from "./experience";

/** A Home metric points at a highlight in experience.ts, so the numbers cannot drift apart. */
export type MetricRef = {
  experienceId: string;
  highlightIndex: number;
  value: string;
  label: string;
};

export const profile = {
  name: "Andrew Polovets",
  title: "Product Builder",
  oneLiner:
    "Product builder with 7 years of experience shipping data-intensive, real-time platforms at the intersection of product, data and engineering. I turn ambiguous problems into solutions that scale, and leave users' workflows and the team's delivery faster than I found them.",
  status: "Open to product roles",
  location: "Remote, worldwide",
  about: {
    summary:
      "At Mento I work on the core transaction flows of a multi-currency platform: I find where users drop off and ship the fixes, and with the CPO I co-led its first airdrop campaign and pushed through a full redesign. At Corva AI I built AI tools on top of real-time drilling data and set the RFC and delivery standards that engineering and product adopted. At Spherity I worked across the frontend and backend of a digital identity platform and made it faster and easier to debug.",
    motivation:
      "I'm a hands-on product builder: I take an idea from the first sketch to production myself. What I enjoy most is the work around the build: talking to users and customers, digging into research, aligning people whose interests pull in different directions, and deciding what is worth building at all.",
    stack: [
      "TypeScript",
      "JavaScript",
      "Node.js",
      "NestJS",
      "Next.js",
      "React",
      "PostgreSQL",
      "MongoDB",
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
      "Real-time drilling analytics (oil and gas)",
      "AI-native productivity tools",
      "Digital identity and verifiable credentials",
      "Fintech and FX",
      "Enterprise B2B SaaS",
    ],
  },
  metrics: [
    {
      experienceId: "mento",
      highlightIndex: 1,
      value: "60%",
      label: "lower external API costs ($1,200 → $480/month) and 41% faster responses after unifying 8 on/off-chain data sources into one cached Analytics API",
    },
    {
      experienceId: "mento",
      highlightIndex: 3,
      value: "50%",
      label: "fewer post-release hotfixes (6 → 3/month) and a 40% shorter delivery cycle after leading the move to a monorepo with standardized CI/CD",
    },
    {
      experienceId: "corva",
      highlightIndex: 3,
      value: "55–65%",
      label: "fewer production incidents (~8–10 → ~3–4/month) after establishing pre-release gates with automated regression and smoke tests across 15 teams",
    },
  ] satisfies MetricRef[],
  lookingFor: "Product Engineer, Product Manager or Product Lead roles.",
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
