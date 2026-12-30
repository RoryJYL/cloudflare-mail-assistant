import { MAIL_BATCH_LIMIT } from "@server/api/contract";
import type { V1MessageSummaryDto } from "@server/api/dto";
import { useState } from "react";
import { useBatchMessages } from "@/api";
import { useSidebar } from "@/components/ui/sidebar";
import { toggleMailRange } from "./selection-actions";

export function useMailSelection(items: readonly V1MessageSummaryDto[], scope: string) {
  const { isMobile } = useSidebar();
  const batch = useBatchMessages();
  // The header can enter selection mode before the first row is checked.
  const [waitingForSelection, setWaitingForSelection] = useState(false);
  const [checkedIds, setCheckedIds] = useState(() => new Set<string>());
  const [anchor, setAnchor] = useState<string | null>(null);
  const [targets, setTargets] = useState<readonly V1MessageSummaryDto[]>([]);
  const [previous, setPrevious] = useState(scope);
  const selected = items.filter((m) => checkedIds.has(m.id));

  const selecting = waitingForSelection || selected.length > 0;

  function replaceSelection(rows: readonly V1MessageSummaryDto[]) {
    setWaitingForSelection(false);
    setCheckedIds(new Set(rows.map((m) => m.id)));
    setAnchor(null);
  }

  // Never resurrect a selection or a pending confirmation after navigation or a refetch.
  if (previous !== scope) {
    setPrevious(scope);
    replaceSelection([]);
    setTargets([]);
  } else if (selected.length !== checkedIds.size) {
    replaceSelection(selected);
  }

  function toggleCheck(id: string, shift: boolean) {
    if (batch.isPending) return;
    setWaitingForSelection(false);
    const next = toggleMailRange(items, checkedIds, id, shift ? anchor : null);
    setCheckedIds(next);
    setAnchor(next.size ? id : null);
  }

  return {
    batch,
    selected,
    table: {
      isMobile,
      selecting,
      onToggleSelection: () => (selecting ? replaceSelection([]) : setWaitingForSelection(true)),
      checkedIds,
      pending: batch.isPending,
      onToggleCheck: toggleCheck,
      onToggleAll: () => replaceSelection(selected.length === items.length ? [] : items),
      onDeleteOne: (item: V1MessageSummaryDto) => setTargets([item]),
    },
    bar: {
      isMobile,
      selected,
      batch,
      onClear: () => replaceSelection([]),
      onLimit: () => replaceSelection(selected.slice(0, MAIL_BATCH_LIMIT)),
      onDelete: () => setTargets(selected),
    },
    deletion: {
      targets,
      batch,
      onClose: () => setTargets([]),
      onRemove: (ids: string[]) => {
        const removed = new Set(ids);
        setCheckedIds((prev) => new Set([...prev].filter((id) => !removed.has(id))));
        setAnchor(null);
      },
    },
  };
}

export type MailTableSelection = ReturnType<typeof useMailSelection>["table"];
