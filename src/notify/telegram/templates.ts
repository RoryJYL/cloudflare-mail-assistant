import { truncate as clip, singleLine } from "../../lib/text";
import { authLabel } from "../../render/labels";
import type { Template } from "../channel";
import type { SummaryNotice } from "../notice";
import type { InlineButton } from "./api";

export interface TelegramMessage {
  readonly html: string;
  readonly text: string;
  silent: boolean;
  buttons: InlineButton[];
}

interface TelegramTemplateOptions {
  dashboardUrl: string | null;
  quietNonUrgent: boolean;
}

export const MAX_TEXT = 4000;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function hashtag(s: string): string {
  return `#${s.replace(/[^\p{L}\p{N}_]/gu, "")}`;
}

function buttons(n: SummaryNotice, dashboardUrl: string | null): InlineButton[] {
  const result: InlineButton[] = [];
  const tracking = n.facts.find((f) => f.label === "单号")?.value;
  if (!n.spoofWarning) {
    if (n.code && n.code.length <= 256)
      result.push({ text: "复制验证码", copy_text: { text: n.code }, style: "primary" });
    else if (!n.code && tracking && tracking.length <= 256)
      result.push({ text: "复制单号", copy_text: { text: tracking } });
  }
  if (dashboardUrl) {
    const url = new URL(n.id ? "/dashboard/messages" : "/dashboard/", dashboardUrl);
    if (n.id) url.searchParams.set("id", n.id);
    result.push({ text: n.spoofWarning ? "在看板中核对" : "查看邮件", url: url.href });
  }
  return result;
}

// 仅提取明确表示有效期的短语，不依据收件时间推算失效时刻。
function validity(value: string): string | undefined {
  const zh = value.match(
    /(?:有效期(?:为|是)?\s*[:：]?\s*(\d+\s*(?:分钟|小时|秒))|(\d+\s*(?:分钟|小时|秒))\s*内(?:有效|使用|输入|完成验证))/u,
  );
  if (zh) return `${zh[1] || zh[2]}内有效`;
  return value.match(/\b(?:valid for|expires? in)\s+\d+\s+(?:seconds?|minutes?|hours?)\b/i)?.[0];
}

function content(n: SummaryNotice) {
  // 先遮盖，再截断和转义。摘要、发件人和折叠内容也可能出现在通知预览中。
  const clean = (value: string) => singleLine(n.code ? value.replaceAll(n.code, "••••••") : value);
  const field = (value: string, limit: number) => esc(clip(clean(value), limit));
  const subject = clean(n.subject);
  const summary = clean(n.summary);
  const keyPoints = n.keyPoints.map(clean);
  const name = clean(n.sender?.name || "");
  const address = clean(n.sender?.address || "");
  const domain = address.slice(address.lastIndexOf("@") + 1);
  const recipient = field(n.envelopeTo, 254);
  const route = `${esc(clip(domain || "未知发件人", 80))} → ${recipient}`;
  const short = subject
    .replace(/^你的\s*(?=.+验证码)/u, "")
    .replace(/\s*[:：-]?\s*••••••\s*$/u, "")
    .trim();
  let title = short && short !== "(无主题)" ? short : n.code ? "验证码" : n.categoryLabel;
  if (
    name &&
    !title.toLowerCase().includes(name.toLowerCase()) &&
    (n.category === "personal" || n.code)
  ) {
    title = `${clip(name, 24)} · ${title}`;
  }
  title = clip(title, 56);
  const lines: string[] = [];
  if (n.spoofWarning) {
    lines.push(`<b>⚠️ 发件域名未通过 DMARC 验证，可能是冒充</b>`, "请勿点击邮件链接或付款。");
  }
  lines.push(`<b>${esc(title)}</b>${n.importance === "high" ? "  #重要" : ""}`);

  const facts = n.facts.map((f) => ({ label: clean(f.label), value: clean(f.value) }));
  const deadline = facts.find((f) => f.label === "截止")?.value;
  const lifetime =
    n.code && !deadline ? validity([subject, summary, ...keyPoints].join(" ")) : undefined;
  if (n.code) {
    const extra = lifetime && !title.includes(lifetime) ? ` · ${esc(lifetime)}` : "";
    lines.push(`<tg-spoiler>${esc(n.code)}</tg-spoiler>${extra}`);
  }
  // 只在摘要未重复标题时展示。金额和期限若已出现在短摘要里，就地加粗。
  const snippet =
    summary &&
    summary !== subject &&
    !title.includes(summary) &&
    (!n.code || (!lifetime && !deadline && !summary.includes("••••••")))
      ? clip(summary, 72)
      : "";
  const highlights: string[] = [];
  let rest = snippet;
  let formatted = "";
  const byPosition = facts.sort((a, b) => snippet.indexOf(a.value) - snippet.indexOf(b.value));
  for (const { label, value } of byPosition) {
    if (!value || value === "••••••" || title.includes(value)) continue;
    const text = esc(clip(value, 72));
    const pos = rest.indexOf(value);
    if (pos >= 0) {
      formatted +=
        esc(rest.slice(0, pos)) + (label === "单号" ? `<code>${text}</code>` : `<b>${text}</b>`);
      rest = rest.slice(pos + value.length);
    } else if (label === "金额") highlights.push(`<b>${text}</b>`);
    else if (label === "截止") highlights.push(`截止 <b>${text}</b>`);
    else if (label === "单号") highlights.push(`单号 <code>${text}</code>`);
    else highlights.push(`${esc(clip(label, 12))} ${text}`);
  }
  if (snippet) lines.push(formatted + esc(rest));
  if (highlights.length) lines.push(highlights.join(" · "));

  const auth = (["spf", "dkim", "dmarc"] as const)
    .map((k) => `${k.toUpperCase()} ${authLabel(n.auth[k])}`)
    .join(" · ");
  const details = [
    `原主题　${esc(clip(subject, 200))}`,
    ...(summary && summary !== subject && summary !== snippet ? [esc(clip(summary, 600))] : []),
    ...[...new Set(keyPoints)]
      .filter((p) => p && p !== summary && p !== subject)
      .slice(0, 5)
      .map((p) => `• ${esc(clip(p, 200))}`),
  ];
  const meta = [
    `发件人　${name ? `${esc(clip(name, 64))} · ` : ""}${esc(clip(address || "未知", 254))}`,
    `收件人　${recipient}`,
    `收件时间　${field(n.when, 40)}`,
    auth,
    `${field(n.path, 50)} · 置信度 ${Math.round(n.confidence * 100)}% · ${hashtag(n.categoryLabel)}`,
  ];
  return { lines, route, details, meta };
}

// 兼容消息按完整行裁剪。先为鉴权等固定字段和闭合标签留出空间。
function classicText({ lines, route, details, meta }: ReturnType<typeof content>): string {
  const start = `${lines.join("\n")}\n<blockquote expandable>${route}\n${meta.join("\n")}`;
  const end = "</blockquote>";
  let remaining = MAX_TEXT - start.length - end.length;
  if (remaining < 0) return [...lines, route, ...meta.slice(2)].join("\n");
  const rows = [start];
  for (const row of details) {
    const size = row.length + 1;
    if (size > remaining) continue;
    rows.push(row);
    remaining -= size;
  }
  return rows.join("\n") + end;
}

export function summaryTemplate(
  opts: TelegramTemplateOptions,
): Template<SummaryNotice, TelegramMessage> {
  return {
    render(n) {
      // 两种格式共享同一份脱敏内容。只有发送渠道读取的格式才会生成。
      const parts = content(n);
      let html: string | undefined;
      let text: string | undefined;
      return {
        get html() {
          const { lines, route, details, meta } = parts;
          html ??= `<p>${lines.join("<br>")}</p><details><summary>${route}</summary><p>${[...details, ...meta].join("<br>")}</p></details>`;
          return html;
        },
        get text() {
          text ??= classicText(parts);
          return text;
        },
        buttons: buttons(n, opts.dashboardUrl),
        silent: opts.quietNonUrgent && !n.urgent,
      };
    },
  };
}
