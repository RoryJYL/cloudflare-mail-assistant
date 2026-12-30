import { useCallback } from "react";
import { useMailboxState, useReader } from "@/lib/url-state";
import { useCompose } from "./compose-context";
import { MessageDetail } from "./lazy-message-detail";
import { MessagesSection } from "./messages-section";

export function MessagesPage() {
  const [state, setState] = useMailboxState();
  const [openDetail, closeDetail] = useReader();
  const { openCompose } = useCompose();
  const { id, ...filters } = state;

  const handleDeleted = useCallback(
    (deletedIds: string[]) => {
      if (id && deletedIds.includes(id)) closeDetail();
    },
    [id, closeDetail],
  );

  return (
    <div className="mailbox-page flex flex-col gap-4">
      <MessagesSection
        filters={filters}
        selectedId={id}
        onChange={setState}
        onOpen={openDetail}
        onDeleted={handleDeleted}
      />

      <MessageDetail
        id={id}
        onClose={closeDetail}
        onSelectMessage={openDetail}
        onOpenCompose={openCompose}
      />
    </div>
  );
}
