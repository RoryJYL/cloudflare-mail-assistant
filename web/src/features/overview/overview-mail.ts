import type { RangeKey } from "@server/dashboard/contract";
import {
  type MailboxFilters,
  PAGE_PATH,
  parseMailboxState,
  serializeMailboxState,
} from "@/lib/url-state";

// Dashboard counts include archived and snoozed mail, unlike the active inbox views.
export function overviewMailUrl(
  range: RangeKey,
  filter: Partial<Pick<MailboxFilters, "category" | "outcome">>,
) {
  return (
    PAGE_PATH.messages +
    serializeMailboxState({ ...parseMailboxState(""), view: "all", range, ...filter })
  );
}
