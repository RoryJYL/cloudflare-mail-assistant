import { Fragment, type ReactElement, type ReactNode } from "react";
import {
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
  Menu as Root,
} from "./ui/menu";

export interface MenuItemConfig {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  onSelect?: () => void;
}
export function Menu({
  trigger,
  onOpen,
  items,
  side,
  align,
}: {
  trigger: ReactElement;
  onOpen?: () => void;
  items: MenuItemConfig[];
  side?: "bottom" | "right";
  align?: "end" | "start";
}) {
  return (
    <Root
      onOpenChange={(open) => {
        if (open) onOpen?.();
      }}
    >
      <MenuTrigger render={trigger} />
      <MenuContent
        align={align}
        side={side}
        className="max-h-(--available-height) max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain"
      >
        {items.map((item) => (
          <Fragment key={item.id}>
            {item.separatorBefore && <MenuSeparator />}
            {item.disabled ? (
              <MenuGroup>
                <MenuLabel className="flex items-center gap-2 text-glaze-n700 [overflow-wrap:anywhere]">
                  {item.icon}
                  {item.label}
                </MenuLabel>
              </MenuGroup>
            ) : (
              <MenuItem variant={item.danger ? "danger" : "default"} onClick={item.onSelect}>
                {item.icon}
                {item.label}
              </MenuItem>
            )}
          </Fragment>
        ))}
      </MenuContent>
    </Root>
  );
}
