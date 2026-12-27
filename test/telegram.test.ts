import { describe, expect, it, vi } from "vitest";
import { loadConfig } from "../src/config";
import type { TelegramStatusResponse } from "../src/dashboard/contract";
import { handleTelegramApi, type TelegramApiDeps } from "../src/dashboard/telegram-api";
import { silentLogger } from "../src/lib/logger";
import { parseMail } from "../src/mail/parse";
import { broadcast, type NoticeChannel } from "../src/notify/channel";
import { createChannels } from "../src/notify/factory";
import { type SummaryNotice, toSummaryNotice } from "../src/notify/notice";
import {
  type SendMessageParams,
  type SendRichMessageParams,
  TelegramApi,
  TelegramError,
} from "../src/notify/telegram/api";
import { TelegramChannel } from "../src/notify/telegram/channel";
import { hashtag, MAX_TEXT, summaryTemplate } from "../src/notify/telegram/templates";
import { handleEmail } from "../src/pipeline/handle-email";
import { defaultSettings } from "../src/policy/defaults";
import {
  CF_AUTH,
  classification,
  eml,
  FakeInbound,
  makeDeps,
  signals,
  testConfig,
} from "./helpers";

const TOKEN = "123456789:AAH_fake-token-for-tests-0123456789abcdef";
const opts = { dashboardUrl: "https://assistant.example.com", quietNonUrgent: true };

async function notice(over: Parameters<typeof classification>[0] = {}, mailOpts = {}) {
  return toSummaryNotice({
    id: "msg-1",
    mail: await parseMail(eml({ subject: "Invoice <42>", ...mailOpts })),
    classification: classification(over),
    signals: signals(),
    envelopeTo: "me@mydomain.net",
    receivedAt: new Date("2026-11-30T10:10:00Z"),
    timeZone: "Asia/Shanghai",
  });
}

class RecordingApi {
  sent: SendMessageParams[] = [];
  rich: SendRichMessageParams[] = [];
  fail: Error | null = null;
  async sendRichMessage(p: SendRichMessageParams) {
    this.rich.push(p);
    if (this.fail) throw this.fail;
    return {};
  }
  async sendMessage(p: SendMessageParams) {
    if (this.fail) throw this.fail;
    this.sent.push(p);
    return {};
  }
  async getMe() {
    return { id: 1, username: "assistant_bot", first_name: "分拣" };
  }
  async recentChats() {
    return [{ id: 42, type: "private" as const, first_name: "Alice", username: "alice_user" }];
  }
}

describe("SummaryNotice", () => {
  it("验证码优先取 AI 提取的，标题以验证码开头", async () => {
    const n = await notice({ category: "verification", keyInfo: { verificationCode: "482913" } });
    expect(n.code).toBe("482913");
    expect(n.title).toBe("[验证码 482913] Invoice <42>");
    expect(n.urgent).toBe(true);
  });

  it("没有验证码时以分类开头；关键信息不含验证码", async () => {
    const n = await notice({ keyInfo: { amount: "¥3,200.00", trackingNumber: "SF1" } });
    expect(n.title).toBe("[通知] Invoice <42>");
    expect(n.facts).toEqual([
      { label: "金额", value: "¥3,200.00" },
      { label: "单号", value: "SF1" },
    ]);
    expect(n.urgent).toBe(false);
  });

  it("DMARC 未通过时提醒可能冒充", async () => {
    const n = toSummaryNotice({
      mail: await parseMail(eml()),
      classification: classification(),
      signals: signals({
        auth: { spf: "pass", dkim: "fail", dmarc: "fail", authservId: "mx.cloudflare.net" },
      }),
      envelopeTo: "i@x.com",
      receivedAt: new Date(),
      timeZone: "Asia/Shanghai",
    });
    expect(n.spoofWarning).toBe(true);
  });
});

describe("Telegram 摘要模板", () => {
  it("登录验证码在标题下遮罩，提取有效期，正文去重，详情保留原文", async () => {
    const n = await notice(
      {
        category: "verification",
        summary: "Vicu 发送登录验证码，需在 10 分钟内使用",
        keyInfo: { verificationCode: "482913" },
      },
      { subject: "你的 Vicu 登录验证码", from: "Vicu <no-reply@app.vicu.trading>" },
    );
    const m = summaryTemplate(opts).render(n);
    expect(m.html.split("<details>")[0]).toBe(
      "<p><b>Vicu 登录验证码</b><br><tg-spoiler>482913</tg-spoiler> · 10 分钟内有效</p>",
    );
    expect(m.html).toContain("<summary>app.vicu.trading → me@mydomain.net</summary>");
    expect(m.html).toContain("你的 Vicu 登录验证码");
    expect(m.html).toContain(n.summary);
    expect(m.buttons).toEqual([
      { text: "复制验证码", copy_text: { text: "482913" }, style: "primary" },
      { text: "查看邮件", url: "https://assistant.example.com/dashboard/messages?id=msg-1" },
    ]);
    expect(m.silent).toBe(false);
  });

  it("配对邮件未提取验证码时不生成复制按钮和虚构的期限", async () => {
    const n = await notice({ category: "verification", summary: "请验证邮箱并输入配对码。" });
    const m = summaryTemplate(opts).render(n);
    expect(m.html).toContain(n.summary);
    expect(m.html).not.toMatch(/tg-spoiler|有效/);
    expect(m.buttons.map((b) => b.text)).toEqual(["查看邮件"]);
  });

  it("转义 HTML，区分重要标签和分类，普通消息用可展开引用", async () => {
    const n = await notice({
      importance: "high",
      keyPoints: ["要点一"],
      summary: "<details> & <b>",
    });
    const m = summaryTemplate(opts).render(n);
    expect(m.text.split("\n")[0]).toBe("<b>Invoice &lt;42&gt;</b>  #重要");
    expect(m.text).toContain("<blockquote expandable>");
    expect(m.text).not.toContain("<details>");
    for (const body of [m.html, m.text]) {
      expect(body).toContain("&lt;details&gt; &amp; &lt;b&gt;");
      expect(body).toContain("• 要点一");
      expect(body).toContain("SPF 通过 · DKIM 通过 · DMARC 通过");
      expect(body).toContain("2026/11/30 18:10");
      expect(body).toContain("#通知");
    }
  });

  it("金额、截止和单号在短摘要中只出现一次，单号可复制", async () => {
    const n = await notice({
      summary: "请在 12 月 31 日前支付 ¥128.00。",
      keyInfo: { amount: "¥128.00", deadline: "12 月 31 日", trackingNumber: "SF&001" },
    });
    const m = summaryTemplate(opts).render(n);
    const lead = m.html.split("<details>")[0];
    expect(lead).toContain("请在 <b>12 月 31 日</b>前支付 <b>¥128.00</b>。");
    expect(lead?.match(/¥128/g)).toHaveLength(1);
    expect(lead).toContain("单号 <code>SF&amp;001</code>");
    expect(m.buttons[0]).toEqual({ text: "复制单号", copy_text: { text: "SF&001" } });
  });

  it("有效期不从无关的重试时间推断，长标题末尾的事实仍然显示", async () => {
    const n = await notice(
      { summary: "请在 10 分钟后重试。", keyInfo: { verificationCode: "A1BC", amount: "¥99" } },
      { subject: `${"长".repeat(90)}¥99` },
    );
    const m = summaryTemplate(opts).render(n);
    expect(m.html).not.toContain("分钟内有效");
    expect(m.html.split("<details>")[0]).toContain("<b>¥99</b>");
  });

  it("不紧急的静音；关掉静音设置后都响铃；没有看板地址就不带看板按钮", async () => {
    const n = await notice();
    expect(summaryTemplate(opts).render(n).silent).toBe(true);
    expect(summaryTemplate({ ...opts, quietNonUrgent: false }).render(n).silent).toBe(false);
    expect(summaryTemplate({ ...opts, dashboardUrl: null }).render(n).buttons).toEqual([]);
  });

  it("超长内容收缩到 Telegram 上限以内", async () => {
    const n = await notice({
      summary: "&".repeat(5000),
      keyPoints: Array.from({ length: 5 }, (_, i) => `${i}${"<".repeat(900)}`),
    });
    const m = summaryTemplate(opts).render(n);
    expect(m.text.length).toBeLessThanOrEqual(MAX_TEXT);
    expect(m.text).toMatch(/<\/blockquote>$/);
    expect(m.text).toContain("DMARC 通过");
    expect(m.html).toContain("• 4&lt;");
    expect(m.html).toMatch(/<\/details>$/);
  });

  it("DMARC 未通过时在摘要前提醒", async () => {
    const n = { ...(await notice()), spoofWarning: true, code: "451671" };
    const m = summaryTemplate(opts).render(n);
    expect(m.text).toMatch(/^<b>⚠️ .*DMARC.*可能是冒充/);
    expect(m.html).toMatch(/^<p><b>⚠️ /);
    expect(m.buttons.map((b) => b.text)).toEqual(["在看板中核对"]);
  });

  it("话题标签去掉不允许的字符", () => {
    expect(hashtag("Clairic + 复核")).toBe("#Clairic复核");
  });
});

describe("TelegramApi", () => {
  it("错误信息不含令牌", async () => {
    const api = new TelegramApi(TOKEN, {
      fetch: async () =>
        Response.json({ ok: false, error_code: 401, description: "Unauthorized" }, { status: 401 }),
    });
    const err = await api.getMe().catch((e) => e);
    expect(err).toBeInstanceOf(TelegramError);
    expect(err.code).toBe(401);
    expect(String(err.message)).not.toContain(TOKEN);
  });

  it("429 时按 retry_after 等待后重试一次", async () => {
    let calls = 0;
    const waits: number[] = [];
    const api = new TelegramApi(TOKEN, {
      sleep: async (ms) => {
        waits.push(ms);
      },
      fetch: async () => {
        calls++;
        return calls === 1
          ? Response.json(
              {
                ok: false,
                error_code: 429,
                description: "Too Many",
                parameters: { retry_after: 2 },
              },
              { status: 429 },
            )
          : Response.json({ ok: true, result: { message_id: 1 } });
      },
    });
    await api.sendMessage({ chat_id: "1", text: "x", parse_mode: "HTML" });
    expect(calls).toBe(2);
    expect(waits).toEqual([2000]);
  });

  it("查找会话：去重，新的在前", async () => {
    const api = new TelegramApi(TOKEN, {
      fetch: async () =>
        Response.json({
          ok: true,
          result: [
            {
              update_id: 1,
              message: { chat: { id: 1, type: "private", first_name: "A" }, date: 1 },
            },
            { update_id: 2, message: { chat: { id: -5, type: "group", title: "家" }, date: 2 } },
            {
              update_id: 3,
              message: { chat: { id: 1, type: "private", first_name: "A" }, date: 3 },
            },
          ],
        }),
    });
    expect((await api.recentChats()).map((c) => c.id)).toEqual([1, -5]);
  });
});

describe("渠道", () => {
  function observeFormats(n: SummaryNotice) {
    const message = summaryTemplate(opts).render(n);
    const rich = vi.spyOn(message, "html", "get");
    const classic = vi.spyOn(message, "text", "get");
    const render = vi.fn(() => message);
    return { rich, classic, templates: { summary: { render } } };
  }

  it("按设置决定是否接受重点邮件即时通知", async () => {
    const api = new RecordingApi();
    const n = await notice();
    const { rich, classic, templates } = observeFormats(n);
    const ch = new TelegramChannel(api, {
      chatId: "42",
      summaries: true,
      templates,
    });
    expect(ch.accepts(n)).toBe(true);
    await ch.send(n);
    expect(rich).toHaveBeenCalledTimes(1);
    expect(classic).not.toHaveBeenCalled();
    expect(api.rich[0]).toMatchObject({
      chat_id: "42",
      rich_message: { html: expect.stringContaining("<details>") },
      disable_notification: true,
    });
  });

  it("风险消息禁用富消息自动链接，保留受信任的看板入口", async () => {
    const api = new RecordingApi();
    const ch = new TelegramChannel(api, {
      chatId: "42",
      summaries: true,
      templates: { summary: summaryTemplate(opts) },
    });
    const n = await notice({ summary: "请访问 https://billing.example 支付" });
    await ch.send({ ...n, auth: { ...n.auth, dmarc: "fail" }, spoofWarning: true });
    expect(api.rich[0]?.rich_message.skip_entity_detection).toBe(true);
    expect(api.rich[0]?.reply_markup?.inline_keyboard).toEqual([
      [{ text: "在看板中核对", url: "https://assistant.example.com/dashboard/messages?id=msg-1" }],
    ]);
  });

  it.each([
    [404, "Not Found", true],
    [400, "Bad Request: can't parse entities", true],
    [400, "Bad Request: chat not found", false],
    [403, "Forbidden", false],
    [429, "Too many requests", false],
    [500, "Server error", false],
    [0, "Timeout", false],
  ] as const)("富消息失败 %i %s 时只对明确格式拒绝回退", async (code, description, retry) => {
    const n = await notice({ keyInfo: { verificationCode: "123456" } });
    const { rich, classic, templates } = observeFormats(n);
    const methods: string[] = [];
    const api = new TelegramApi(TOKEN, {
      fetch: async (url, init) => {
        const method = String(url).split("/").pop() || "";
        methods.push(method);
        if (method === "sendRichMessage") {
          if (!code) throw new Error("Timeout");
          return Response.json({ ok: false, error_code: code, description }, { status: code });
        }
        const body = JSON.parse(String(init?.body));
        expect(body.text).toContain("<blockquote expandable>");
        expect(body.link_preview_options.is_disabled).toBe(true);
        expect(body.reply_markup.inline_keyboard[0][0].copy_text.text).toBe("123456");
        return Response.json({ ok: true, result: {} });
      },
    });
    const ch = new TelegramChannel(api, {
      chatId: "42",
      summaries: true,
      templates,
    });
    const pending = ch.send(n);
    expect(classic).not.toHaveBeenCalled();
    if (retry) await pending;
    else await expect(pending).rejects.toBeInstanceOf(TelegramError);
    expect(templates.summary.render).toHaveBeenCalledTimes(1);
    expect(rich).toHaveBeenCalledTimes(1);
    expect(classic).toHaveBeenCalledTimes(retry ? 1 : 0);
    expect(methods).toEqual(retry ? ["sendRichMessage", "sendMessage"] : ["sendRichMessage"]);
  });

  it("兼容模式不尝试富消息，保留静音、按钮及遮罩", async () => {
    const api = new RecordingApi();
    const n = await notice({ keyInfo: { verificationCode: "987654" } });
    const { rich, classic, templates } = observeFormats(n);
    const ch = new TelegramChannel(api, {
      chatId: "42",
      format: "classic",
      summaries: true,
      templates,
    });
    await ch.send(n);
    expect(rich).not.toHaveBeenCalled();
    expect(classic).toHaveBeenCalledTimes(1);
    expect(api.rich).toHaveLength(0);
    expect(api.sent[0]?.text).toContain("<tg-spoiler>987654</tg-spoiler>");
    expect(api.sent[0]?.disable_notification).toBe(false);
    expect(api.sent[0]?.reply_markup?.inline_keyboard[0]?.[0]).toMatchObject({
      copy_text: { text: "987654" },
    });
  });

  it("一个渠道失败不影响其他渠道，也不抛错", async () => {
    const sent: string[] = [];
    const ok: NoticeChannel = {
      name: "ok",
      accepts: () => true,
      send: async () => {
        sent.push("ok");
      },
    };
    const bad: NoticeChannel = {
      name: "bad",
      accepts: () => true,
      send: async () => {
        throw new Error("boom");
      },
    };
    const res = await broadcast([bad, ok], await notice(), silentLogger);
    expect(sent).toEqual(["ok"]);
    expect(res).toEqual([
      { channel: "bad", ok: false, error: "boom" },
      { channel: "ok", ok: true },
    ]);
  });

  it("没有配置或开关都关时不装配 Telegram", () => {
    const s = defaultSettings(testConfig());
    expect(createChannels(testConfig(), { ...s, telegramSummaries: true })).toEqual([]);
    const tg = { telegram: { token: TOKEN, chatId: "42" }, dashboardUrl: null };
    expect(createChannels(tg, s)).toEqual([]);
    expect(createChannels(tg, { ...s, telegramSummaries: true })).toHaveLength(1);
  });
});

describe("流程接入", () => {
  function recordingChannel() {
    const notices: string[] = [];
    const ch: NoticeChannel = {
      name: "rec",
      accepts: () => true,
      send: async (n) => {
        notices.push(n.title);
      },
    };
    return { ch, notices };
  }

  it("即时推送的邮件同步到附加渠道；渠道失败不影响邮件投递", async () => {
    const { ch, notices } = recordingChannel();
    const deps = makeDeps({
      classifier: { name: "fake", classify: async () => classification({ category: "personal" }) },
      channels: [ch],
    });
    const out = await handleEmail(new FakeInbound(eml({ subject: "Hi" })), deps);
    expect(out.decision.action).toBe("forward");
    expect(deps.mailer.sent).toHaveLength(1);
    expect(notices).toEqual(["[个人] Hi"]);

    const broken: NoticeChannel = {
      name: "bad",
      accepts: () => true,
      send: async () => {
        throw new Error("telegram down");
      },
    };
    const deps2 = makeDeps({
      classifier: { name: "fake", classify: async () => classification({ category: "personal" }) },
      channels: [broken],
    });
    await handleEmail(new FakeInbound(eml()), deps2);
    expect(deps2.mailer.sent).toHaveLength(1);
  });

  it("普通收件和被规则隔离的邮件不推送", async () => {
    const { ch, notices } = recordingChannel();
    await handleEmail(new FakeInbound(eml()), makeDeps({ channels: [ch] }));
    await handleEmail(
      new FakeInbound(eml({ auth: CF_AUTH("fail", "fail", "fail") })),
      makeDeps({ channels: [ch] }),
    );
    expect(notices).toEqual([]);
  });
});

describe("Telegram 配置", () => {
  const base = {
    DESTINATION_ADDRESS: "me@x.com",
    SENDER_ADDRESS: "t@x.com",
  };

  it("令牌和会话都正确时启用；配置错误只关闭 Telegram，不影响其他配置", () => {
    expect(
      loadConfig({ ...base, TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: "-1001234" }).telegram,
    ).toEqual({ token: TOKEN, chatId: "-1001234", format: "rich" });
    expect(
      loadConfig({
        ...base,
        TELEGRAM_BOT_TOKEN: TOKEN,
        TELEGRAM_CHAT_ID: "42",
        TELEGRAM_FORMAT: "classic",
      }).telegram?.format,
    ).toBe("classic");
    const bad = loadConfig({ ...base, TELEGRAM_BOT_TOKEN: "nope", TELEGRAM_CHAT_ID: "42" });
    expect(bad.telegram).toBeNull();
    expect(bad.telegramIssue).toContain("格式错误");
    expect(bad.telegramIssue).not.toContain("nope");
    expect(loadConfig({ ...base, TELEGRAM_BOT_TOKEN: TOKEN }).telegramIssue).toContain(
      "TELEGRAM_CHAT_ID",
    );
    expect(loadConfig(base).telegramIssue).toBeNull();
  });

  it("看板地址只接受 https，只保留 origin", () => {
    expect(
      loadConfig({ ...base, DASHBOARD_URL: "https://a.example.com/dashboard/" }).dashboardUrl,
    ).toBe("https://a.example.com");
    expect(loadConfig({ ...base, DASHBOARD_URL: "http://a.example.com" }).dashboardUrl).toBeNull();
  });
});

const get = () => new Request("https://x/dashboard/api/telegram");
const post = (body: unknown) =>
  new Request("https://x/dashboard/api/telegram/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("Telegram 看板接口", () => {
  function deps(over: Partial<TelegramApiDeps> = {}) {
    const api = new RecordingApi();
    const d: TelegramApiDeps = {
      config: {
        ...testConfig(),
        telegram: { token: TOKEN, chatId: "42" },
        telegramIssue: null,
        dashboardUrl: "https://assistant.example.com",
      },
      token: TOKEN,
      api: () => api,
      settings: async () => defaultSettings(testConfig()),
      logger: silentLogger,
      now: () => new Date("2026-12-01T00:00:00Z"),
      ...over,
    };
    return { d, api };
  }

  it("状态：返回机器人信息和会话 id，不返回令牌", async () => {
    const { d } = deps();
    const res = await handleTelegramApi("GET", "/telegram", get(), d);
    const body = (await res?.json()) as TelegramStatusResponse;
    expect(body).toMatchObject({
      tokenSet: true,
      chatId: "42",
      bot: { username: "assistant_bot" },
    });
    expect(JSON.stringify(body)).not.toContain(TOKEN);
  });

  it("试发：按当前静音设置发到配置的会话", async () => {
    const { d, api } = deps();
    const res = await handleTelegramApi("POST", "/telegram/test", post({}), d);
    expect(res?.status).toBe(200);
    expect(api.rich[0]?.chat_id).toBe("42");
    expect(api.rich[0]?.rich_message.html).toContain("测试消息");
    expect(api.rich[0]?.reply_markup?.inline_keyboard[0]?.[0]).toMatchObject({
      text: "复制验证码",
      copy_text: { text: "482913" },
    });
  });

  it("试发失败时说明原因", async () => {
    const { d, api } = deps();
    api.fail = new TelegramError(
      "Telegram sendMessage 失败（400）：Bad Request: chat not found",
      400,
    );
    const res = await handleTelegramApi("POST", "/telegram/test", post({}), d);
    expect(res?.status).toBe(502);
    const body = (await res?.json()) as { error: string } | undefined;
    expect(body?.error).toContain("会话不存在");
  });

  it("查找会话；没有令牌时说明原因", async () => {
    const { d } = deps();
    const res = await handleTelegramApi("GET", "/telegram/chats", get(), d);
    expect(await res?.json()).toEqual({
      items: [{ id: "42", type: "private", label: "Alice（@alice_user）" }],
    });
    const none = await handleTelegramApi("GET", "/telegram/chats", get(), deps({ token: null }).d);
    expect(none?.status).toBe(409);
  });
});

it("主题、摘要、要点和金额里的重复验证码不会出现在通知预览", async () => {
  const n = await notice(
    {
      category: "verification",
      summary: "代码是 482913",
      keyPoints: ["登录 482913"],
      keyInfo: { verificationCode: "482913", amount: "482913" },
    },
    { subject: "Code 482913" },
  );
  const result = summaryTemplate(opts).render(n);
  expect(result.text.match(/482913/g)).toHaveLength(1);
  expect(result.html.match(/482913/g)).toHaveLength(1);
  expect(result.text).toContain("<tg-spoiler>482913</tg-spoiler>");
  expect(result.buttons[0]).toMatchObject({ copy_text: { text: "482913" } });
});
