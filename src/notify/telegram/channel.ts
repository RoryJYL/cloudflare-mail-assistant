import type { NoticeChannel, Template } from "../channel";
import type { Notice, SummaryNotice } from "../notice";
import { type TelegramApi, TelegramError } from "./api";
import type { TelegramMessage } from "./templates";

export interface TelegramChannelOptions {
  chatId: string;
  format?: "rich" | "classic";
  summaries: boolean;
  templates: {
    summary: Template<SummaryNotice, TelegramMessage>;
  };
}

export class TelegramChannel implements NoticeChannel {
  readonly name = "telegram";

  constructor(
    private readonly api: Pick<TelegramApi, "sendMessage" | "sendRichMessage">,
    private readonly opts: TelegramChannelOptions,
  ) {}

  accepts(notice: Notice): boolean {
    return notice.kind === "summary" && this.opts.summaries;
  }

  async send(notice: Notice): Promise<void> {
    const msg = this.opts.templates.summary.render(notice);
    const delivery = {
      chat_id: this.opts.chatId,
      disable_notification: msg.silent,
      ...(msg.buttons.length ? { reply_markup: { inline_keyboard: [msg.buttons] } } : {}),
    };
    if (this.opts.format !== "classic") {
      try {
        await this.api.sendRichMessage({
          ...delivery,
          rich_message: { html: msg.html, skip_entity_detection: notice.spoofWarning },
        });
        return;
      } catch (error) {
        // 只在接口明确拒绝格式时降级。超时或 5xx 时消息可能已经送达。
        if (!(error instanceof TelegramError)) throw error;
        const rejected =
          error.code === 400 &&
          /rich[_ ]message|parse|entities|format|unsupported|message is too long/i.test(
            error.message,
          );
        if (error.code !== 404 && !rejected) throw error;
      }
    }
    await this.api.sendMessage({
      ...delivery,
      text: msg.text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
  }
}
