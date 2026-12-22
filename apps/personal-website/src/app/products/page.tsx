import type { Metadata } from "next";

import { CompactProductRow, FeaturedProductCard, SecondaryProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import { SectionHeader, card, monoLabel } from "@/components/ui";
import { products, productsByTier } from "@/data/products";

export const metadata: Metadata = {
  title: "Products",
  description: `Products I build end to end: ${products.map((product) => product.name).join(", ")}.`,
  alternates: { canonical: "/products" },
};

export default function ProductsPage() {
  const featured = productsByTier("featured");
  const secondary = productsByTier("secondary");
  const compact = productsByTier("compact");
  const workflow = productsByTier("workflow");

  return (
    <div className="px-5 pb-10 pt-16 sm:pt-24">
      <div className="mx-auto max-w-page">
        <SectionHeader
          as="h1"
          id="products-title"
          eyebrow="Products"
          title="What I'm building."
          lead="Every product here began with a problem I ran into myself. Living with it first shows me what a solution has to do for anyone else."
          align="left"
        />
        <div className="mt-12 space-y-4">
          {featured.map((product) => (
            <Reveal key={product.slug}>
              <FeaturedProductCard product={product} />
            </Reveal>
          ))}
          {secondary.map((product) => (
            <Reveal key={product.slug} delay={80}>
              <SecondaryProductCard product={product} />
            </Reveal>
          ))}
        </div>
        {compact.length > 0 ? (
          <Reveal delay={120} className={`${card} mt-10 p-3 sm:p-4`}>
            <h2 className={`${monoLabel} px-3 pb-2 pt-2 sm:px-4`}>More in progress</h2>
            <ul className="divide-y divide-white/[0.06]">
              {compact.map((product) => (
                <li key={product.slug}>
                  <CompactProductRow product={product} />
                </li>
              ))}
            </ul>
          </Reveal>
        ) : null}
        {workflow.length > 0 ? (
          <section aria-labelledby="workflow-title" className="mt-16">
            <Reveal>
              <h2 id="workflow-title" className="text-2xl font-medium tracking-tight text-silver sm:text-3xl">
                How I build them.
              </h2>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-cream/85">
                The repositories behind every product above, and the agentic frameworks for development and testing that
                run in them.
              </p>
            </Reveal>
            <div className="mt-8 space-y-4">
              {workflow.map((product, index) => (
                <Reveal key={product.slug} delay={index * 60}>
                  <SecondaryProductCard product={product} />
                </Reveal>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
