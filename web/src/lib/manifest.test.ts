import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAGE_PATH } from "./url-state";

interface Icon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

const manifest = JSON.parse(readFileSync("web/public/manifest.webmanifest", "utf8")) as {
  icons: Icon[];
  shortcuts: { url: string; icons: Icon[] }[];
};

describe("工作台安装清单", () => {
  it("应用身份独立于启动页，所有快捷入口均在工作台内", () => {
    expect(manifest).toMatchObject({
      id: "/dashboard/",
      scope: "/dashboard/",
      start_url: PAGE_PATH.messages,
      display: "standalone",
    });
    expect(manifest.shortcuts.map(({ url }) => url).sort()).toEqual(
      [PAGE_PATH.messages, PAGE_PATH.glance, `${PAGE_PATH.messages}?compose=1`].sort(),
    );
  });

  it("安装图标、可裁剪图标和快捷入口均有匹配声明尺寸的 PNG", () => {
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );
    for (const icon of [...manifest.icons, ...manifest.shortcuts.flatMap((s) => s.icons)]) {
      expect(icon.src).toMatch(/^\/dashboard\/icons\/[\w-]+\.png$/);
      expect(icon.type).toBe("image/png");
      const bytes = readFileSync(icon.src.replace("/dashboard/", "web/public/"));
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes);
    }
  });
});
