"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { KnowledgeCellValue } from "@repo/api/todex";

import { todexClient } from "@lib/todex-client";
import { KnowledgeCellEditor } from "./knowledge-database-cell";
import { PropertyIcon } from "./knowledge-database-controls";

/** The database a doc belongs to. The table uses the same query, so both stay in sync. */
export function useKnowledgeDatabase(databaseId: string | null) {
  return useQuery({
    queryKey: ["knowledge-database", databaseId],
    queryFn: () => todexClient.knowledgeDatabases.get(databaseId!),
    enabled: databaseId !== null,
  });
}

export function DatabaseDocProperties({
  docId,
  databaseId,
}: {
  docId: string;
  databaseId: string;
}) {
  const queryClient = useQueryClient();
  const database = useKnowledgeDatabase(databaseId);
  const save = useMutation({
    mutationFn: async (input: {
      propertyId: string;
      value: KnowledgeCellValue;
    }) => {
      await todexClient.docs.update(docId, {
        properties: { [input.propertyId]: input.value },
      });
      return todexClient.knowledgeDatabases.get(databaseId);
    },
    onSuccess: (next) => {
      queryClient.setQueryData(["knowledge-database", databaseId], next);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not save the property",
      ),
  });

  const data = database.data;
  const row = data?.docs.find((item) => item.id === docId);
  const properties = data?.properties.filter((p) => p.type !== "title") ?? [];
  if (!data || !row || properties.length === 0) return null;

  return (
    <dl className="mb-6 flex flex-col gap-1.5 border-b border-[#222] pb-6 text-sm">
      {properties.map((property) => (
        <div
          key={property.id}
          className="grid grid-cols-[160px_minmax(0,1fr)] items-center gap-3"
        >
          <dt className="flex min-w-0 items-center gap-2 text-[#8a8a8a]">
            <PropertyIcon type={property.type} />
            <span className="truncate">{property.name}</span>
          </dt>
          <dd className="min-h-9 rounded-md border-b border-[#262626] hover:bg-surface">
            <KnowledgeCellEditor
              value={row.cells[property.id] ?? null}
              property={property}
              disabled={save.isPending}
              onSave={(value) =>
                save.mutate({ propertyId: property.id, value })
              }
              onCreateOption={async (option) => {
                const next =
                  await todexClient.knowledgeDatabases.updateProperty(
                    databaseId,
                    property.id,
                    { options: [...property.options, option] },
                  );
                queryClient.setQueryData(
                  ["knowledge-database", databaseId],
                  next,
                );
              }}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}
