import { afterEach, describe, expect, it, vi } from "vitest";
import { getStoredTheme, resolveTheme, setTheme } from "./theme";

describe("Glaze 主题迁移", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("沿用旧版 color-scheme 偏好，跟随系统时清除手动设置", () => {
    const storage = new Map([["color-scheme", "light"]]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key),
        removeItem: (key: string) => storage.delete(key),
      },
      matchMedia: () => ({ matches: true }),
      dispatchEvent: vi.fn(),
    });
    expect(resolveTheme(getStoredTheme())).toBe("light");
    setTheme("system");
    expect(storage.size).toBe(0);
    expect(resolveTheme(getStoredTheme())).toBe("dark");
  });

  it("浏览器禁用存储时仍可切换，恢复存储后以新选择为准", () => {
    const setItem = vi.fn().mockImplementationOnce(() => {
      throw new Error("unavailable");
    });
    vi.stubGlobal("window", {
      localStorage: { getItem: () => "light", setItem },
      dispatchEvent: vi.fn(),
    });
    setTheme("dark");
    expect(getStoredTheme()).toBe("dark");
    setTheme("light");
    expect(setItem).toHaveBeenLastCalledWith("color-scheme", "light");
    expect(getStoredTheme()).toBe("light");
  });
});
