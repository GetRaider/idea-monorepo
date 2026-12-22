import { profile } from "@/data/profile";

import { ContactLinks } from "./ContactLinks";
import { card, monoLabel } from "./ui";

/** "Where I'm heading": target roles, what I want from them and direct contacts. Closes every page via the footer. */
export function ContactBlock({ headingId }: { headingId: string }) {
  return (
    <div className={`${card} p-6 sm:p-8`}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <p className={monoLabel}>{profile.heading.title}</p>
          <h2 id={headingId} className="mt-3 text-2xl font-medium tracking-tight text-cream sm:text-3xl">
            {profile.lookingFor}
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-cream/85">{profile.heading.body}</p>
          <p className="mt-2 text-sm text-mist">
            Based in {profile.location}, open to {profile.workPreference}.
          </p>
        </div>
        <ContactLinks className="lg:shrink-0 lg:flex-nowrap lg:justify-end" />
      </div>
    </div>
  );
}
