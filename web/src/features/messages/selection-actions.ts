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
