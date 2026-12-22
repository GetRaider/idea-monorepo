import type { Metadata } from "next";
import Link from "next/link";

import { Reveal } from "@/components/Reveal";
import { ExternalIcon, SectionHeader, card, monoLabel, textLink } from "@/components/ui";
import { approach } from "@/data/approach";
import { getProduct } from "@/data/products";
import { profile } from "@/data/profile";

export const metadata: Metadata = {
  title: "Approach",
  description: `How ${profile.name} builds products: ${approach.steps.map((step) => step.title.toLowerCase()).join(", ")}.`,
  alternates: { canonical: "/approach" },
};

export default function ApproachPage() {
  return (
    <div className="px-5 pb-10 pt-16 sm:pt-24">
      <div className="mx-auto max-w-4xl">
        <SectionHeader as="h1" id="approach-title" eyebrow="Approach" title="How I build." lead={approach.lead} align="left" />

        <ol className="mt-12 space-y-4">
          {approach.steps.map((step, index) => (
            <Reveal as="li" key={step.title} delay={index * 60} className={`${card} p-6 sm:p-8`}>
              <div className="flex gap-5 sm:gap-8">
                <p aria-hidden="true" className="w-8 shrink-0 font-mono text-sm text-ember sm:pt-1.5">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-semibold tracking-tight text-accent sm:text-2xl">{step.title}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-cream/90">{step.body}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>

        <Reveal className={`${card} mt-10 p-6 sm:p-8`}>
          <h2 className="text-xl font-semibold tracking-tight text-accent sm:text-2xl">{approach.ai.title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-cream/90">
            {approach.ai.body}{" "}
            <Link href={`/products/${approach.ai.proofSlug}`} className={textLink}>
              See it in Todex
            </Link>
          </p>
          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <p className={monoLabel}>My setup</p>
            <p className="mt-2 text-[15px] leading-relaxed text-cream/90">{approach.ai.setup.intro}</p>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
              {approach.ai.setup.items.map((item) => (
                <div key={item.tool} className="contents">
                  <dt className="text-sm font-medium text-ember">{item.tool}</dt>
                  <dd className="text-sm leading-relaxed text-mist">{item.role}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {approach.ai.frameworks.map((framework, index) => (
            <Reveal key={framework.name} delay={index * 60} className={`${card} flex flex-col p-6 sm:p-8`}>
              <p className={monoLabel}>{framework.status}</p>
              <h3 className="mt-3 text-lg font-semibold tracking-tight text-cream sm:text-xl">{framework.name}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-cream/90">{framework.summary}</p>
              <ul className="mt-5 space-y-3 border-t border-white/[0.08] pt-4">
                {framework.points.map((point) => (
                  <li key={point} className="flex gap-3 text-sm leading-relaxed text-mist">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ember" />
                    {point}
                  </li>
                ))}
              </ul>
              <ul className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5">
                {getProduct(framework.productSlug)?.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={`${textLink} inline-flex items-center gap-1.5 text-sm`}>
                      {link.label} <ExternalIcon className="size-3.5" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}
