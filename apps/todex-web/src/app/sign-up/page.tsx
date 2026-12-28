"use client";

import { useRouter } from "next/navigation";

import { WaitlistCard } from "@components/waitlist-card";

/** Sign-up is closed during early access, so this address leads to the waitlist. */
export default function SignUpPage() {
  const router = useRouter();
  return <WaitlistCard onBack={() => router.push("/sign-in")} />;
}
