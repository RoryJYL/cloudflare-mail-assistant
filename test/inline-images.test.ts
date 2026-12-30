import { describe, expect, it } from "vitest";
import { createInlineImageResolver } from "../src/mail/inline-images";
import { parseMailBody } from "../src/mail/parse";
import { sanitizeMailHtml } from "../src/mail/sanitize-html";

const gif = "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
const logo = {
  contentId: "<logo@example.test>",
  mimeType: "image/gif",
  content: Uint8Array.from(atob(gif), (c) => c.charCodeAt(0)),
};

describe("邮件正文的内嵌图片", () => {
  it("仅解析同一封 multipart/related 邮件中 img 的 CID，保留外部图片策略", async () => {
    const eml = [
      "MIME-Version: 1.0",
      'Content-Type: multipart/related; boundary="parts"',
      "",
      "--parts",
      "Content-Type: text/html; charset=utf-8",
      "",
      '<p>cid:logo@example.test</p><img alt="Logo" src="cid:logo%40example.test">',
      '<img src="https://cdn.example.test/banner.png">',
      "--parts",
      "Content-Type: image/gif",
      "Content-ID: <logo@example.test>",
      "Content-Transfer-Encoding: base64",
      "",
      gif,
      "--parts--",
    ].join("\r\n");
    const { html, attachments } = await parseMailBody(new TextEncoder().encode(eml));
    for (const allowRemoteImages of [false, true]) {
      const result = sanitizeMailHtml(html ?? "", {
        allowRemoteImages,
        resolveInlineImage: createInlineImageResolver(attachments),
      });
      expect(result.html).toContain("<p>cid:logo@example.test</p>");
      expect(result.html).toContain(`src="data:image/gif;base64,${gif}"`);
      expect(result.html).toContain(
        `<img ${allowRemoteImages ? "src" : "data-blocked-src"}="https://cdn.example.test/banner.png">`,
      );
      expect(result.remoteImages.map((image) => image.url)).toEqual([
        "https://cdn.example.test/banner.png",
      ]);
    }
  });

  it("处理大小写不同的 CID 前缀和尖括号，不解析未知或损坏的引用", () => {
    const resolve = createInlineImageResolver([logo]);
    expect(resolve("CID:%3Clogo%40example.test%3E")).toBe(`data:image/gif;base64,${gif}`);
    expect(resolve("cid:unknown")).toBeNull();
    expect(resolve("cid:logo%zz")).toBeNull();
    expect(resolve("https://logo@example.test")).toBeNull();
    expect(createInlineImageResolver([])("cid:logo@example.test")).toBeNull();
  });

  it("拒绝非位图、伪造类型以及超出预算的重复引用", () => {
    const content = new Uint8Array(900_000);
    content.set(logo.content);
    const resolve = createInlineImageResolver([
      { ...logo, content },
      { ...logo, contentId: "vector", mimeType: "image/svg+xml" },
      { ...logo, contentId: "wrong-type", mimeType: "image/png" },
      { ...logo, contentId: "fake", content: new TextEncoder().encode("<svg />") },
    ]);
    expect(resolve("cid:vector")).toBeNull();
    expect(resolve("cid:wrong-type")).toBeNull();
    expect(resolve("cid:fake")).toBeNull();
    expect(resolve("cid:logo@example.test")?.length).toBe(
      1_200_000 + "data:image/gif;base64,".length,
    );
    expect(resolve("cid:logo@example.test")).toBeNull();
  });
});
