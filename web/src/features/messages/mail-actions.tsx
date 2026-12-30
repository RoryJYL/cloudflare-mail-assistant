import { CaretDown, DotsThree } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Menu, type MenuItemConfig } from "@/components/action-menu";
import { Button } from "@/components/ui/button";

export function MailActions({
  subject,
  items,
  pending,
  onOpen,
}: {
  subject?: string;
  items: MenuItemConfig[];
  pending?: boolean;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Menu
      align="end"
      items={items}
      onOpen={onOpen}
      trigger={
        subject ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${t("messages.moreActions")} · ${subject}`}
            disabled={pending}
          >
            <DotsThree weight="bold" size={22} aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" variant="secondary" size="sm" disabled={pending}>
            {t("messages.actions")}
            <CaretDown weight="bold" size={14} aria-hidden="true" />
          </Button>
        )
      }
    />
  );
}
