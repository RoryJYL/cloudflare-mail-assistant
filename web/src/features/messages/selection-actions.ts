import type { V1MessageSummaryDto } from "@server/api/dto";

type SelectedMail = Pick<V1MessageSummaryDto, "id" | "isRead" | "archivedAt">;

// Starred and All may contain a mix of archived and unarchived messages.
// Only update rows that need to change so existing archive dates survive.
export function selectionActions(items: readonly SelectedMail[]): {
  read: { op: "mark_read" | "mark_unread"; ids: string[] };
  archive: { op: "archive" | "unarchive"; ids: string[] };
} {
  const unread = items.filter((item) => !item.isRead);
  const unarchived = items.filter((item) => !item.archivedAt);
  const ids = items.map((item) => item.id);
  return {
    read: unread.length
      ? { op: "mark_read", ids: unread.map((item) => item.id) }
      : { op: "mark_unread", ids },
    archive: unarchived.length
      ? { op: "archive", ids: unarchived.map((item) => item.id) }
      : { op: "unarchive", ids },
  };
}

// Shift extends the last checkbox action in display order, including across loaded pages.
export function toggleMailRange(
  items: readonly { id: string }[],
  checked: ReadonlySet<string>,
  id: string,
  anchor: string | null,
) {
  const next = new Set(checked);
  const end = items.findIndex((m) => m.id === id);
  if (end < 0) return next;
  const start = items.findIndex((m) => m.id === anchor);
  const range = start < 0 ? [{ id }] : items.slice(Math.min(start, end), Math.max(start, end) + 1);
  for (const m of range) {
    if (checked.has(id)) next.delete(m.id);
    else next.add(m.id);
  }
  return next;
}
