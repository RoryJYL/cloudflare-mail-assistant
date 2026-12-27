import type { DayCount } from "@server/dashboard/contract";
import type { Action } from "@server/domain/types";
import { SERIES } from "./labels";

export type DayRow = { day: string; total: number } & Record<Action, number>;

const DAY_MS = 86_400_000;

export function dailyRows(
  daily: DayCount[],
  days: number,
  generatedAt: string,
  dayKey: (d: Date) => string,
): DayRow[] {
  const now = new Date(generatedAt).getTime();
  const rows = new Map<string, DayRow>();
  // The API uses a rolling window. Its first (partial) calendar day can
  // contain real messages, even for the 24h view. Step by local date labels
  // rather than subtracting 24h repeatedly across a DST change.
  const first = Date.parse(dayKey(new Date(now - days * DAY_MS)));
  const last = Date.parse(dayKey(new Date(now)));
  for (let time = first; time <= last; time += DAY_MS) {
    const day = new Date(time).toISOString().slice(0, 10);
    rows.set(day, { day, forward: 0, inbox: 0, quarantine: 0, total: 0 });
  }
  for (const r of daily) {
    const row = rows.get(r.day);
    if (!row || !SERIES.includes(r.action)) continue;
    row[r.action] += r.count;
    row.total += r.count;
  }
  return [...rows.values()];
}

export function niceScale(max: number, ticks = 4): { step: number; max: number; ticks: number[] } {
  const raw = Math.max(1, max / ticks);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const step = Math.max(1, Math.ceil((n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow));
  const top = step * Math.max(1, Math.ceil(max / step));
  const list: number[] = [];
  for (let v = 0; v <= top; v += step) list.push(v);
  return { step, max: top, ticks: list };
}

export function labelEvery(count: number): number {
  return count <= 10 ? 1 : count <= 20 ? 3 : 5;
}

export function showDayLabel(index: number, count: number): boolean {
  return (count - 1 - index) % labelEvery(count) === 0;
}
