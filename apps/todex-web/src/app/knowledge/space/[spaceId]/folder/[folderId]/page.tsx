import { redirect } from "next/navigation";

export default async function KnowledgeSpaceFolderPage({
  params,
}: {
  params: Promise<{ spaceId: string; folderId: string }>;
}) {
  const { folderId } = await params;
  redirect(`/knowledge/folder/${folderId}`);
}
