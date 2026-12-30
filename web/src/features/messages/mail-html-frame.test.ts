import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MailHtmlFrame } from "./mail-html-frame";

describe("MailHtmlFrame", () => {
  it.each([false, true])("使用空白沙箱和独立的图片策略，外部图片放行 %s", (allowRemoteImages) => {
    const markup = renderToStaticMarkup(
      createElement(MailHtmlFrame, {
        title: "邮件正文",
        html: '<img src="https://sender.example/image"><script>bad()</script>',
        allowRemoteImages,
      }),
    );
    expect(markup).toContain('sandbox="allow-same-origin');
    expect(markup).not.toMatch(
      /allow-scripts|allow-forms|allow-top-navigation|sender\.example|bad\(\)/,
    );
    expect(markup).toContain("no-referrer");
    expect(markup).toContain("Content-Security-Policy");
    expect(markup).toContain(allowRemoteImages ? "img-src data: https:;" : "img-src data:;");
  });
});
