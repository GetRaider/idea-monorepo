"use client";

import { useRouter } from "next/navigation";

import { CounterFormDialog } from "./counter-form-dialog";
import { useCreateCounter } from "./use-counters";

/** Creates a Counter, linked to `spaceId` when given, and opens it. */
export function CreateCounterDialog({
  defaultSectionId,
  spaceId,
  onClose,
}: CreateCounterDialogProps) {
  const router = useRouter();
  const createCounter = useCreateCounter((counterId) => {
    onClose();
    router.push(`/planning/counters/${counterId}`);
  });

  return (
    <CounterFormDialog
      defaultSectionId={defaultSectionId}
      isPending={createCounter.isPending}
      onClose={onClose}
      onSubmit={(values) =>
        createCounter.mutate({
          ...values,
          spaceIds: spaceId ? [spaceId] : [],
          showInToday: true,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        })
      }
    />
  );
}

interface CreateCounterDialogProps {
  /** The section a new Counter starts in. */
  defaultSectionId?: string | null;
  spaceId?: string;
  onClose: () => void;
}
