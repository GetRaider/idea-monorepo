"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Table2 } from "lucide-react";
import { toast } from "sonner";
import { applyKnowledgeView } from "@repo/api/todex";
import type { KnowledgeDatabase, KnowledgeProperty } from "@repo/api/todex";

import { FileTextIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { KnowledgeCellEditor } from "./knowledge-database-cell";
import {
  AddPropertyDialog,
  ColumnMenu,
  DatabaseMenu,
  FilterButton,
  RowMenu,
  SortButton,
  ViewPills,
  type DatabaseContext,
} from "./knowledge-database-controls";

export function KnowledgeDatabaseTable({
  databaseId,
  onDeleted,
}: {
  databaseId: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = ["knowledge-database", databaseId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => todexClient.knowledgeDatabases.get(databaseId),
  });
  const mutation = useMutation({
    mutationFn: (perform: () => Promise<KnowledgeDatabase>) => perform(),
    onSuccess: (value) => {
      queryClient.setQueryData(key, value);
      void queryClient.invalidateQueries({ queryKey: ["docs"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Couldn't save database",
      ),
  });
  const [addingColumn, setAddingColumn] = useState(false);
  const data = query.data;
  const rows = useMemo(
    () =>
      data ? applyKnowledgeView(data.docs, data.properties, data.view) : [],
    [data],
  );
  const busy = mutation.isPending;
  const run = (perform: () => Promise<KnowledgeDatabase>) =>
    mutation.mutate(perform);
  const reload = () => todexClient.knowledgeDatabases.get(databaseId);
  // A row is a doc: change the doc, then reload the database it belongs to.
  const runOnDoc = (perform: () => Promise<unknown>) =>
    run(async () => {
      await perform();
      return reload();
    });

  if (query.isLoading) {
    return (
      <div className="knowledge-db-shell p-4 text-sm text-muted-foreground">
        Loading database…
      </div>
    );
  }
  if (query.isError || !data) {
    return (
      <div className="knowledge-db-shell rounded-xl border border-border p-4 text-sm text-muted-foreground">
        Database removed
      </div>
    );
  }

  const database = data;
  const ctx: DatabaseContext = {
    database,
    run,
    updateView: (patch) =>
      run(() => todexClient.knowledgeDatabases.updateView(databaseId, patch)),
  };
  const lastPropertyId = database.properties.at(-1)?.id;

  function createOption(property: KnowledgeProperty, option: string) {
    return mutation
      .mutateAsync(() =>
        todexClient.knowledgeDatabases.updateProperty(databaseId, property.id, {
          options: [...property.options, option],
        }),
      )
      .then(() => undefined);
  }

  function duplicate(row: KnowledgeDatabase["docs"][number]) {
    runOnDoc(async () => {
      const source = await todexClient.docs.get(row.id);
      const before = new Set(database.docs.map((doc) => doc.id));
      const after = await todexClient.knowledgeDatabases.addDoc(databaseId);
      const copy = after.docs.find((doc) => !before.has(doc.id));
      if (!copy) return;
      const titleId = database.properties.find((p) => p.type === "title")?.id;
      const properties = Object.fromEntries(
        Object.entries(row.cells).filter(([id]) => id !== titleId),
      );
      await todexClient.docs.update(copy.id, {
        title: `${row.title || "Untitled"} copy`,
        properties,
        ...(source.type === "common" ? { body: source.body } : {}),
      });
    });
  }

  return (
    <div
      className="knowledge-db-shell group/db my-6 rounded-xl border border-border bg-[#171717] text-sm"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Table2
            size={16}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate font-semibold">{database.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {database.docs.length} {database.docs.length === 1 ? "doc" : "docs"}
          </span>
          {busy ? (
            <span className="text-xs text-muted-foreground">Saving…</span>
          ) : null}
        </div>
        <div className="flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover/db:opacity-100">
          <SortButton ctx={ctx} />
          <FilterButton ctx={ctx} />
          <DatabaseMenu
            ctx={ctx}
            onDeleted={() => {
              void queryClient.invalidateQueries({ queryKey: ["docs"] });
              queryClient.removeQueries({ queryKey: key });
              onDeleted?.();
            }}
          />
        </div>
      </div>
      <ViewPills ctx={ctx} />
      <div className="w-full overflow-x-auto border-t border-border">
        <table className="knowledge-db-grid w-full min-w-[480px] table-fixed border-collapse text-left">
          <thead>
            <tr>
              {database.properties.map((property) => (
                <th
                  key={property.id}
                  scope="col"
                  className="group/th min-w-[150px] border-b border-r border-border bg-[#1c1c1c] p-0 align-middle last:border-r-0"
                >
                  <div className="flex items-center gap-1 px-2.5 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#dedede]">
                      {property.name}
                    </span>
                    <ColumnMenu ctx={ctx} property={property} />
                    {property.id === lastPropertyId ? (
                      <button
                        type="button"
                        aria-label="Add column"
                        className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
                        onClick={() => setAddingColumn(true)}
                      >
                        <Plus size={14} />
                      </button>
                    ) : null}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="group/row hover:bg-[#202020]">
                {database.properties.map((property) => (
                  <td
                    key={property.id}
                    className="relative h-10 border-b border-r border-border p-0 last:border-r-0"
                  >
                    {property.type === "title" ? (
                      <button
                        type="button"
                        onClick={() => router.push(`/knowledge/${row.id}`)}
                        className="flex h-10 w-full min-w-0 items-center gap-2 px-3 text-left hover:text-white"
                      >
                        <FileTextIcon
                          size={14}
                          className="shrink-0 text-muted-foreground"
                        />
                        <span className="truncate">
                          {row.title || "Untitled"}
                        </span>
                      </button>
                    ) : (
                      <KnowledgeCellEditor
                        value={row.cells[property.id] ?? null}
                        property={property}
                        disabled={busy}
                        onSave={(value) =>
                          runOnDoc(() =>
                            todexClient.docs.update(row.id, {
                              properties: { [property.id]: value },
                            }),
                          )
                        }
                        onCreateOption={(option) =>
                          createOption(property, option)
                        }
                      />
                    )}
                    {property.id === lastPropertyId ? (
                      <div className="absolute right-1 top-1/2 -translate-y-1/2">
                        <RowMenu
                          row={row}
                          onOpen={() => router.push(`/knowledge/${row.id}`)}
                          onDuplicate={() => duplicate(row)}
                          onDelete={async () => {
                            await todexClient.docs.remove(row.id);
                            queryClient.setQueryData(key, await reload());
                            void queryClient.invalidateQueries({
                              queryKey: ["docs"],
                            });
                          }}
                        />
                      </div>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">
            {database.docs.length ? "No docs match this view." : "No docs yet."}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() =>
          run(() => todexClient.knowledgeDatabases.addDoc(databaseId))
        }
        disabled={busy}
        className="w-full rounded-b-xl px-3 py-2 text-left text-xs text-muted-foreground hover:bg-[#202020] hover:text-foreground"
      >
        + New doc
      </button>
      {addingColumn ? (
        <AddPropertyDialog
          onClose={() => setAddingColumn(false)}
          onSubmit={(body) =>
            run(() =>
              todexClient.knowledgeDatabases.addProperty(databaseId, body),
            )
          }
        />
      ) : null}
    </div>
  );
}
