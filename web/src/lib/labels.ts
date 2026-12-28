import type { Action, AuthStatus, Category, StoredAction } from "@server/domain/types";
import { CATEGORY_ORDER } from "@server/render/labels";
import i18n from "@/i18n";
import { HUE_PALETTES, type Hue, type Status } from "@/lib/tokens";

export { CATEGORY_ORDER };

export const SERIES: readonly Action[] = ["forward", "inbox", "quarantine"];

export const ACTION_STATUS: Record<StoredAction, Status> = {
  forward: "info",
  inbox: "normal",
  quarantine: "error",
  sent: "normal",
};

export const SERIES_COLOR: Record<Action, string> = {
  forward: HUE_PALETTES.sky[500],
  inbox: HUE_PALETTES.peach[500],
  quarantine: HUE_PALETTES.coral[500],
};

const CATEGORY_HUE: Record<Category, Hue> = {
  verification: "periwinkle",
  action_required: "peach",
  personal: "sky",
  transaction: "mint",
  notification: "aqua",
  newsletter: "lilac",
  promotion: "lemon",
  spam: "rose",
  phishing: "coral",
};

const PATH_HUE = {
  clairic: "aqua",
  "clairic+llm": "periwinkle",
  llm: "lilac",
  rule: "mint",
  fallback: "peach",
  user: "sky",
  unknown: "lemon",
} satisfies Record<string, Hue>;

function isKnownPath(path: string): path is keyof typeof PATH_HUE {
  return Object.hasOwn(PATH_HUE, path);
}

export function pathLabel(path: string): string {
  if (isKnownPath(path)) {
    return i18n.t(`domain.paths.${path}`);
  }
  return path;
}

export function pathHue(path: string): Hue {
  return isKnownPath(path) ? PATH_HUE[path] : "sky";
}

export function categoryLabel(c: Category | null): string {
  return c ? i18n.t(`domain.categories.${c}`) : i18n.t("domain.categories.unclassified");
}

export function categoryHue(c: Category): Hue {
  return CATEGORY_HUE[c] ?? "sky";
}

export function actionLabel(a: StoredAction): string {
  return i18n.t(`domain.actions.${a}`);
}

export function authLabel(s: AuthStatus): string {
  return i18n.t(`domain.auth.${s}`);
}
