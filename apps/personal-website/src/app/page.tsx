import Link from "next/link";

import { CompanyMarquee } from "@/components/CompanyMarquee";
import { ContactLinks } from "@/components/ContactLinks";
import { OpenToRolesToast } from "@/components/OpenToRolesToast";
import { OrbitField } from "@/components/OrbitField";
import { ProblemToProduction } from "@/components/ProblemToProduction";
import { FeaturedProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import {
  ArrowLink,
  Eyebrow,
  SectionHeader,
  card,
  ghostButton,
  monoLabel,
  primaryButton,
  textLink,
} from "@/components/ui";
import { productsByTier } from "@/data/products";
import { profile, resolveMetrics } from "@/data/profile";

const aboutLabel =
  "text-xl font-semibold tracking-tight text-accent sm:text-2xl";

export default function HomePage() {
  const metrics = resolveMetrics();
  const [featured] = productsByTier("featured");
  const { about } = profile;

  return (
    <>
      <OpenToRolesToast />
      <section className="relative isolate overflow-hidden px-5 pb-10 pt-20 sm:pb-16 sm:pt-28">
        <OrbitField className="-z-20 [mask-image:linear-gradient(to_bottom,#000_60%,transparent)]" />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_45%_at_50%_40%,rgba(11,17,25,0.45),transparent_65%)]" />
        <div className="mx-auto max-w-4xl text-center">
          <Eyebrow className="max-w-full rounded-2xl text-center sm:rounded-full">
            {profile.status} · Based in {profile.location}
          </Eyebrow>
          <h1 className="mt-7 text-[clamp(2.75rem,7vw,5.5rem)] font-medium leading-[0.98] tracking-[-0.05em] text-silver">
            {profile.name}
          </h1>
          <p className="mt-4 text-xl font-medium tracking-tight text-ember sm:text-2xl">
            {profile.title} <span className="text-mist">·</span> {profile.discipline}
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-cream/85 sm:text-lg">
            {profile.oneLiner}
          </p>
          <div className="mt-9 flex flex-col items-center gap-5">
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/experience" className={primaryButton}>
                View experience
              </Link>
              <Link href="/approach" className={ghostButton}>
                How I work
              </Link>
            </div>
            <ContactLinks className="justify-center" />
          </div>
        </div>
      </section>

      <CompanyMarquee />

      <section aria-labelledby="about-title" className="px-5 py-16 sm:py-24">
        <div className="mx-auto grid max-w-page gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <Reveal className="mb-4 lg:mb-0">
            <SectionHeader
              id="about-title"
              eyebrow="About"
              title="From problem to production."
              align="left"
            />
          </Reveal>
          <Reveal delay={100} className="text-[15px] leading-relaxed text-cream/90">
            <dl>
              <div>
                <dt className={aboutLabel}>Summary</dt>
                <dd className="mt-1.5">{about.summary}</dd>
              </div>
            </dl>
          </Reveal>
          <Reveal delay={150} className="hidden lg:block">
            <ProblemToProduction />
          </Reveal>
          <Reveal delay={100} className="text-[15px] leading-relaxed text-cream/90">
            <dl className="space-y-6">
              <div>
                <dt className={aboutLabel}>Motivation</dt>
                <dd className="mt-1.5 space-y-3">
                  {about.motivation.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </dd>
              </div>
              <div>
                <dt className={aboutLabel}>Stack</dt>
                <dd className="mt-1.5 space-y-1">
                  {Object.entries(about.stack).map(([area, tools]) => (
                    <p key={area}>
                      <span className="font-medium text-cream">{area}:</span>{" "}
                      {tools.join(", ")}.
                    </p>
                  ))}
                </dd>
              </div>
              <div>
                <dt className={aboutLabel}>AI</dt>
                <dd className="mt-1.5">
                  {about.ai.join(", ")}.{" "}
                  <Link
                    href={`/products/${about.aiProofSlug}`}
                    className={textLink}
                  >
                    See it in Todex
                  </Link>
                </dd>
              </div>
              <div>
                <dt className={aboutLabel}>Domains</dt>
                <dd className="mt-1.5">{about.domains.join(", ")}.</dd>
              </div>
            </dl>
          </Reveal>
        </div>
      </section>

      {metrics.length > 0 ? (
        <section aria-labelledby="impact-title" className="px-5 py-16 sm:py-20">
          <div className="mx-auto max-w-page">
            <h2 id="impact-title" className="sr-only">
              Selected impact
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {metrics.map((metric, index) => (
                <Reveal
                  as="li"
                  key={`${metric.experienceId}-${metric.highlightIndex}`}
                  delay={index * 90}
                  className={`${card} flex h-full flex-col p-6`}
                >
                  <p className="text-5xl font-medium tracking-tight text-silver">
                    {metric.value}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-cream/85">
                    {metric.label}
                  </p>
                  {/* Pinned bottom-left so the company sits on the same line in every card. */}
                  <p className={`${monoLabel} mt-auto pt-6`}>
                    {metric.company}
                  </p>
                </Reveal>
              ))}
            </ul>
            <div className="mt-6 text-center">
              <ArrowLink href="/experience">See more</ArrowLink>
            </div>
          </div>
        </section>
      ) : null}

      {featured ? (
        <section
          aria-labelledby="products-title"
          className="px-5 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-page">
            <Reveal className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
              <SectionHeader
                id="products-title"
                eyebrow="Products"
                title="What I'm building."
                lead="Each one started as a problem of my own — I'm patient zero. I build it for myself first, then for people who have the same problem."
                align="left"
              />
              <ArrowLink href="/products">See more</ArrowLink>
            </Reveal>
            <Reveal delay={100} className="mt-10">
              <FeaturedProductCard product={featured} />
            </Reveal>
          </div>
        </section>
      ) : null}

      {/* Section 6 (Where I'm heading + contact) is the footer block, which closes every page. */}
    </>
  );
}
