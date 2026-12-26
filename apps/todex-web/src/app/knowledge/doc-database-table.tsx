"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Table2 } from "lucide-react";
import { applyDocDatabaseView } from "@repo/api/todex";
import type { DocDatabase, DocDatabaseProperty } from "@repo/api/todex";

import { EmptyState } from "@components/empty-state";
import { toast } from "@lib/toast";
import { FileTextIcon, FilterIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { DocDatabaseCellEditor } from "./doc-database-cell";
import {
  AddPropertyDialog,
  ColumnMenu,
  DatabaseMenu,
  FilterButton,
  RowMenu,
  SortButton,
  ViewPills,
  PropertyIcon,
  type DatabaseContext,
} from "./doc-database-controls";

export function DocDatabaseTable({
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
    queryFn: () => todexClient.docDatabases.get(databaseId),
  });
  const mutation = useMutation({
    mutationFn: (perform: () => Promise<DocDatabase>) => perform(),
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
      data ? applyDocDatabaseView(data.docs, data.properties, data.view) : [],
    [data],
  );
  const busy = mutation.isPending;
  const run = (perform: () => Promise<DocDatabase>) => mutation.mutate(perform);
  const reload = () => todexClient.docDatabases.get(databaseId);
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
      run(() => todexClient.docDatabases.updateView(databaseId, patch)),
  };

  function createOption(property: DocDatabaseProperty, option: string) {
    return mutation
      .mutateAsync(() =>
        todexClient.docDatabases.updateProperty(databaseId, property.id, {
          options: [...property.options, option],
        }),
      )
      .then(() => undefined);
  }

  function duplicate(row: DocDatabase["docs"][number]) {
    runOnDoc(async () => {
      const source = await todexClient.docs.get(row.id);
      const before = new Set(database.docs.map((doc) => doc.id));
      const after = await todexClient.docDatabases.addDoc(databaseId);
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
      className="knowledge-db-shell group/db my-6 flex flex-col gap-2 text-sm"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Table2
            size={16}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate text-base font-semibold">
            {database.name}
          </span>
          <span className="shrink-0 text-[13px] text-[#8a8a8a]">
            {database.docs.length} {database.docs.length === 1 ? "doc" : "docs"}
          </span>
          {busy ? (
            <span className="text-xs text-muted-foreground">Saving…</span>
          ) : null}
        </div>
        <div className="flex items-center gap-0.5 opacity-55 transition-opacity focus-within:opacity-100 group-hover/db:opacity-100">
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
      <div className="w-full overflow-x-auto rounded-[10px] border border-[#262626]">
        <table className="knowledge-db-grid w-full min-w-[480px] table-fixed border-collapse text-left">
          <thead>
            <tr>
              {database.properties.map((property) => (
                <th
                  key={property.id}
                  scope="col"
                  className="group/th min-w-[150px] p-0 align-middle"
                >
                  <div className="flex h-9 items-center gap-1.5 px-3 text-[#8a8a8a]">
                    <PropertyIcon type={property.type} />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#8a8a8a]">
                      {property.name}
                    </span>
                    <ColumnMenu ctx={ctx} property={property} />
                  </div>
                </th>
              ))}
              <th scope="col" className="p-0 align-middle">
                <div className="flex h-9 items-center justify-center">
                  <button
                    type="button"
                    aria-label="Add property"
                    className="rounded-md p-1 text-[#8a8a8a] hover:bg-[#242424] hover:text-foreground"
                    onClick={() => setAddingColumn(true)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="group/row hover:bg-[#181818]">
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
                      <DocDatabaseCellEditor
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
                  </td>
                ))}
                <td className="p-0 align-middle">
                  <div className="flex justify-center">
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <EmptyState
            size="sm"
            icon={database.docs.length ? FilterIcon : FileTextIcon}
            title={
              database.docs.length ? "No docs match this view" : "No docs yet"
            }
          />
        ) : null}
        <button
          type="button"
          onClick={() => run(() => todexClient.docDatabases.addDoc(databaseId))}
          disabled={busy}
          className="flex h-[38px] w-full items-center px-3 text-left text-[13px] text-[#8a8a8a] hover:bg-[#242424] hover:text-foreground"
        >
          + New doc
        </button>
      </div>
      {addingColumn ? (
        <AddPropertyDialog
          onClose={() => setAddingColumn(false)}
          onSubmit={(body) =>
            run(() => todexClient.docDatabases.addProperty(databaseId, body))
          }
        />
      ) : null}
    </div>
  );
}
