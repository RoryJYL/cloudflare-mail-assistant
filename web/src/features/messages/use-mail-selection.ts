import { MAIL_BATCH_LIMIT } from "@server/api/contract";
import type { V1MessageSummaryDto } from "@server/api/dto";
import { useState } from "react";
import { useBatchMessages } from "@/api";
import { toggleMailRange } from "./selection-actions";

export function useMailSelection(items: readonly V1MessageSummaryDto[], scope: string) {
  const batch = useBatchMessages();
  const [checkedIds, setCheckedIds] = useState(() => new Set<string>());
  const [anchor, setAnchor] = useState<string | null>(null);
  const [targets, setTargets] = useState<readonly V1MessageSummaryDto[]>([]);
  const [previous, setPrevious] = useState(scope);
  const selected = items.filter((m) => checkedIds.has(m.id));

  function replaceSelection(rows: readonly V1MessageSummaryDto[]) {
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
    setCheckedIds(toggleMailRange(items, checkedIds, id, shift ? anchor : null));
    setAnchor(id);
  }

  return {
    batch,
    selected,
    table: {
      checkedIds,
      pending: batch.isPending,
      onToggleCheck: toggleCheck,
      onToggleAll: () => replaceSelection(selected.length === items.length ? [] : items),
      onDeleteOne: (item: V1MessageSummaryDto) => setTargets([item]),
    },
    bar: {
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
