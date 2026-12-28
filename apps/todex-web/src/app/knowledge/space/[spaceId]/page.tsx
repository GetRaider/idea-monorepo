import { redirect } from "next/navigation";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

export default async function KnowledgeSpacePage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  redirect(tasksUrlHelper.routing.buildSpaceTabUrl(spaceId, "knowledge"));
}
