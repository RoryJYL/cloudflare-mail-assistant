import { describe, expect, it } from "vitest";
import { snoozeOptions } from "./snooze";

describe("稍后处理", () => {
  it("晚上八点开始不再显示今晚", () => {
    expect(snoozeOptions(new Date(2026, 11, 25, 19, 59))[0]?.until).toBe(
      new Date(2026, 11, 25, 20).toISOString(),
    );
    expect(snoozeOptions(new Date(2026, 11, 25, 20)).map((o) => o.preset)).toEqual([
      "tomorrow",
      "nextWeek",
    ]);
  });
  it("周日明早与下周一相同，只显示一次", () => {
    expect(snoozeOptions(new Date(2026, 11, 27, 21))).toEqual([
      { preset: "tomorrow", until: new Date(2026, 11, 28, 9).toISOString() },
    ]);
  });
  it("周一选择下周一会跨年到下一周", () => {
    expect(snoozeOptions(new Date(2026, 11, 28, 10)).at(-1)?.until).toBe(
      new Date(2027, 0, 4, 9).toISOString(),
    );
  });
});
