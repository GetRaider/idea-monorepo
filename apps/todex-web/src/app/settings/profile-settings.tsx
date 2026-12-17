"use client";

import { useSession } from "@lib/auth-client";

export function ProfileSettings() {
  const { data: session } = useSession();

  return (
    <section
      id="profile"
      aria-labelledby="profile-heading"
      className="mt-6 max-w-lg scroll-mt-6 rounded-xl border border-border p-4"
    >
      <h2 id="profile-heading" className="text-sm font-medium">
        Profile
      </h2>
      <dl className="mt-3 grid grid-cols-[80px_1fr] gap-y-2 text-sm">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="truncate">{session?.user.name ?? ""}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="truncate">{session?.user.email ?? ""}</dd>
      </dl>
    </section>
  );
}
