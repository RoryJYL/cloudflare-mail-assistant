export type SnoozePreset = "tonight" | "tomorrow" | "nextWeek";

// Preset labels refer to the user's local clock. Never roll "tonight" into tomorrow.
export function snoozeOptions(now: Date): { preset: SnoozePreset; until: string }[] {
  const today = new Date(now);
  today.setHours(20, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const monday = new Date(now);
  monday.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7));
  monday.setHours(9, 0, 0, 0);
  const options: { preset: SnoozePreset; until: string }[] = [];
  if (today > now) options.push({ preset: "tonight", until: today.toISOString() });
  options.push({ preset: "tomorrow", until: tomorrow.toISOString() });
  if (monday > tomorrow) options.push({ preset: "nextWeek", until: monday.toISOString() });
  return options;
}
