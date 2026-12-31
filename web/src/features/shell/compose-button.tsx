import { PencilSimpleLine } from "@phosphor-icons/react";
import { type RefObject, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSidebar } from "@/components/ui/sidebar";
import { useCompose } from "@/features/messages/compose-context";
import type { Page } from "@/lib/url-state";

const TOP = 8;
const COLLAPSE_AFTER = 24;
const EXPAND_AFTER = 48;
const KEYBOARD_HEIGHT = 120;
const TEXT_FIELD = 'input:not([type="checkbox"], [type="radio"], [type="range"]), textarea';
const PAGES: readonly Page[] = ["overview", "glance", "messages", "sent"];

function isTextField(target: EventTarget | null) {
  return target instanceof Element && target.matches(TEXT_FIELD);
}

function useCompact(scrollRef: RefObject<HTMLElement | null>) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const region = scrollRef.current;
    const outer = region?.parentElement;
    if (!region || !outer) return;
    const position = () => {
      const limit = region.scrollHeight - region.clientHeight;
      const outerLimit = outer.scrollHeight - outer.clientHeight;
      return (
        Math.max(0, Math.min(region.scrollTop, limit)) +
        Math.max(0, Math.min(outer.scrollTop, outerLimit))
      );
    };
    let last = position();
    let travel = 0;
    const update = (event: Event) => {
      if (event.target !== region && event.target !== outer) return;
      const top = position();
      const step = top - last;
      last = top;
      if (!step) return;
      travel = Math.sign(step) === Math.sign(travel) ? travel + step : step;
      if (top < TOP || travel < -EXPAND_AFTER) setCompact(false);
      else if (travel > COLLAPSE_AFTER) setCompact(true);
    };
    const resize = () => {
      last = position();
      travel = 0;
      if (last < TOP) setCompact(false);
    };
    const options = { capture: true, passive: true };
    outer.addEventListener("scroll", update, options);
    window.addEventListener("resize", resize);
    return () => {
      outer.removeEventListener("scroll", update, options);
      window.removeEventListener("resize", resize);
    };
  }, [scrollRef]);

  return compact;
}

function useTyping(scrollRef: RefObject<HTMLElement | null>) {
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const region = scrollRef.current;
    if (!region) return;
    const viewport = window.visualViewport;
    let width = viewport?.width ?? 0;
    let height = viewport?.height ?? 0;
    const focus = (event: FocusEvent) => setTyping(isTextField(event.target));
    const blur = () => setTyping(false);
    const resize = () => {
      if (!viewport) return;
      if (viewport.width !== width) {
        width = viewport.width;
        height = viewport.height;
        return;
      }
      const change = viewport.height - height;
      if (Math.abs(change) < KEYBOARD_HEIGHT) return;
      height = viewport.height;
      const field = document.activeElement;
      if (region.contains(field) && isTextField(field)) setTyping(change < 0);
    };
    region.addEventListener("focusin", focus);
    region.addEventListener("focusout", blur);
    viewport?.addEventListener("resize", resize);
    return () => {
      region.removeEventListener("focusin", focus);
      region.removeEventListener("focusout", blur);
      viewport?.removeEventListener("resize", resize);
    };
  }, [scrollRef]);

  return typing;
}

export function ComposeButton({
  page,
  scrollRef,
}: {
  page: Page;
  scrollRef: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const { isMobile } = useSidebar();
  const { openCompose } = useCompose();
  const compact = useCompact(scrollRef);
  const typing = useTyping(scrollRef);
  if (!isMobile || !PAGES.includes(page)) return null;

  return (
    <button
      type="button"
      data-compose-button=""
      data-compact={compact || undefined}
      data-typing={typing || undefined}
      aria-label={t("mailbox.composeBtn")}
      onClick={() => openCompose({ fromCorner: true })}
      className="compose-button"
    >
      <span className="compose-button-shadow" />
      <span className="compose-button-shadow" data-round="" />
      <span className="compose-button-face">
        <span className="compose-button-label">{t("mailbox.composeBtn")}</span>
      </span>
      <span className="compose-button-icon">
        <PencilSimpleLine size={22} weight="bold" aria-hidden="true" />
      </span>
      <span className="compose-button-ring" />
    </button>
  );
}
