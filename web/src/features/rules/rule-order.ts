import type { SenderRule } from "@server/policy/schema";

// Same condition or a broader earlier domain. Only claim precedence for matches
// on the visible From address, since blocking also checks the envelope sender.
export function priorMatch(rules: readonly SenderRule[], index: number) {
  const current = rules[index];
  if (!current?.enabled || !current.value.trim()) return -1;
  const value = current.value.trim().toLowerCase();
  return rules.findIndex((rule, i) => {
    if (i >= index || !rule.enabled) return false;
    const before = rule.value.trim().toLowerCase();
    if (!before) return false;
    if (current.match === rule.match && value === before) return true;
    if (rule.match === "subject" && current.match === "subject") return value.includes(before);
    if (rule.match !== "domain" || current.match === "subject") return false;
    const domain = current.match === "domain" ? value : value.split("@")[1];
    return domain === before || Boolean(domain?.endsWith(`.${before}`));
  });
}
