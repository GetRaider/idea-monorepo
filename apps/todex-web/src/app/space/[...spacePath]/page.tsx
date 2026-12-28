import type { Metadata } from "next";

import { defaultCrumbs } from "@/components/shell/shell-routes";

import { SpacePage } from "../../planning/space-page";

export async function generateMetadata({
  params,
}: SpaceRouteProps): Promise<Metadata> {
  const { spacePath } = await params;
  const [section] = defaultCrumbs(`/space/${spacePath.join("/")}`, []);
  return section ? { title: section.label } : {};
}

export default function SpaceRoute() {
  return <SpacePage />;
}

interface SpaceRouteProps {
  params: Promise<{ spacePath: string[] }>;
}
