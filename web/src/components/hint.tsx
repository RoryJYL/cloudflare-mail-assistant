import type { ReactElement, ReactNode } from "react";
import { Tooltip as Root, TooltipContent, TooltipTrigger } from "./ui/tooltip";
export function Tooltip({
  children,
  content,
  side,
}: {
  children: ReactElement;
  content: ReactNode;
  side: "right" | "bottom";
}) {
  return (
    <Root>
      <TooltipTrigger render={children} />
      <TooltipContent side={side}>{content}</TooltipContent>
    </Root>
  );
}
