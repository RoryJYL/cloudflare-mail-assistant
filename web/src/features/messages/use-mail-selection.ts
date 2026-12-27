import { useCallback, useMemo, useState } from "react";

// A selection belongs to one search and mailbox. Never restore old checkmarks
// when switching back, even if the same message appears in both lists.
export function useMailSelection(items: readonly { id: string }[], scope: string) {
  const [checkedIds, setCheckedIds] = useState(() => new Set<string>());
  const [previous, setPrevious] = useState(scope);
  if (previous !== scope) {
    setPrevious(scope);
    setCheckedIds(new Set());
  }
  const visibleIdSet = useMemo(() => new Set(items.map((m) => m.id)), [items]);
  const visibleChecked = useMemo(
    () => [...checkedIds].filter((id) => visibleIdSet.has(id)),
    [checkedIds, visibleIdSet],
  );

  const toggleCheck = useCallback((id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setCheckedIds((prev) => {
      const allVisible = items.length > 0 && items.every((m) => prev.has(m.id));
      if (allVisible) return new Set();
      return new Set(items.map((m) => m.id));
    });
  }, [items]);

  return { checkedIds, setCheckedIds, visibleChecked, toggleCheck, toggleAll };
}
