import { ArrowBendUpLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowBendUpLeft";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";
import { BatteryFullIcon } from "@phosphor-icons/react/dist/ssr/BatteryFull";
import { BellSlashIcon } from "@phosphor-icons/react/dist/ssr/BellSlash";
import { CellSignalFullIcon } from "@phosphor-icons/react/dist/ssr/CellSignalFull";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr/GithubLogo";
import { SparkleIcon } from "@phosphor-icons/react/dist/ssr/Sparkle";
import { StripeLogoIcon } from "@phosphor-icons/react/dist/ssr/StripeLogo";
import { TelegramLogoIcon } from "@phosphor-icons/react/dist/ssr/TelegramLogo";
import { TrayIcon } from "@phosphor-icons/react/dist/ssr/Tray";
import { WifiHighIcon } from "@phosphor-icons/react/dist/ssr/WifiHigh";

export function Inbox({ en }: { en: boolean }) {
  const examples = [
    {
      name: en ? "Lin" : "林夏",
      avatar: en ? "L" : "林",
      time: "10:24",
      title: en ? "Design review on Friday" : "周五的设计评审",
      push: true,
      category: en ? "Meeting" : "会议邀请",
      insight: en
        ? "Reply by noon tomorrow to confirm the review on Friday at 3 PM."
        : "请在明天中午前确认能否参加周五 15:00 的评审。",
      body: en
        ? "Hi! Could we move the design review to Friday at 3 PM? We’ll meet in Room A. Let me know by noon tomorrow so I can book the room."
        : "这周的设计评审改到周五下午三点可以吗？麻烦明天中午前告诉我，我好预订 A 会议室。谢谢！",
      reply: en
        ? "Hi Lin, Friday at 3 PM works for me. See you in Room A!"
        : "林夏，周五下午三点我有空。谢谢，我们 A 会议室见！",
    },
    {
      name: "GitHub",
      avatar: <GithubLogoIcon weight="fill" size={24} />,
      time: "09:52",
      title: en ? "Your verification code" : "你的登录验证码",
      push: true,
      category: en ? "Login code" : "验证码",
      insight: en ? "Expires in 10 minutes." : "10 分钟内有效。",
      code: "482916",
      body: en
        ? "Enter 482916 to finish signing in. This code expires in 10 minutes. If you didn’t try to sign in, please ignore this message."
        : "请输入验证码 482916 完成登录，10 分钟内有效。如非本人操作，请忽略此邮件。",
    },
    {
      name: "Stripe",
      avatar: <StripeLogoIcon weight="fill" size={25} />,
      time: "08:16",
      title: en ? "Your June receipt" : "六月订阅收据",
      push: false,
      category: en ? "Receipt" : "订阅收据",
      insight: en
        ? "$29 paid on June 1. Next renewal on July 1. No action needed."
        : "6 月 1 日已扣款 29 美元，7 月 1 日自动续费。",
      body: en
        ? "Your monthly subscription renewed on June 1. We charged $29 to your card ending in 0123. Your next billing date is July 1. Thank you!"
        : "你的月度订阅已续费。6 月 1 日，我们从尾号为 0123 的银行卡扣除了 29 美元。下次扣款日期为 7 月 1 日。",
    },
  ];
  return (
    <section id="demo" aria-labelledby="demo-title">
      <div className="wrap">
        <h2 id="demo-title">
          {en ? (
            <>
              Three emails <em>at a glance</em>
            </>
          ) : (
            <>
              三封来信，<em>一眼看清重点</em>
            </>
          )}
        </h2>
        <p>
          {en
            ? "Choose a message to see which details AI picks out."
            : "选一封来信，看看 AI 找出了哪些关键信息。"}
        </p>
        <div className="inbox">
          <div className="mail-list">
            <div className="list-title">
              <TrayIcon size={20} weight="bold" />
              {en ? "Sample inbox" : "示例收件箱"}
              <span>{examples.length}</span>
            </div>
            <div className="choices">
              {examples.map(({ name, avatar, category }, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={i === 0}
                  aria-controls={`email-${i} alert-${i}`}
                >
                  <span className="avatar">{avatar}</span>
                  <span className="snippet">
                    <strong>{name}</strong>
                    <span>{category}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="preview">
            <section className="phone" aria-label={en ? "Simulated phone" : "模拟手机"}>
              <div className="status" aria-hidden="true">
                <CellSignalFullIcon weight="fill" size={16} />
                <WifiHighIcon weight="bold" size={15} />
                <BatteryFullIcon weight="fill" size={19} />
              </div>
              <div aria-live="polite">
                {examples.map(({ title, name, time, push, insight, code }, i) => (
                  <div key={name} id={`alert-${i}`} hidden={i !== 0}>
                    <time className="clock">{time}</time>
                    {push && (
                      <div className="push">
                        <div className="delivery">
                          <span>
                            <TelegramLogoIcon weight="fill" size={21} />
                          </span>
                          Telegram
                          <small>{en ? "now" : "刚刚"}</small>
                        </div>
                        <strong>
                          {name} · {title}
                        </strong>
                        <p>{insight}</p>
                        {code && (
                          <div className="code-actions">
                            <details className="spoiler">
                              <summary aria-label={en ? "Show or hide code" : "显示或隐藏验证码"}>
                                <span aria-hidden="true">••••••</span>
                              </summary>
                              <b>{code}</b>
                            </details>
                            <button type="button" id="copy" data-code={code}>
                              <CopyIcon size={16} weight="bold" />
                              <span>{en ? "Copy code" : "复制验证码"}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
            <button type="button" id="replay">
              <ArrowClockwiseIcon size={17} weight="bold" />
              {en ? "Replay alert" : "重播推送"}
            </button>
            <div className="quiet" role="status">
              <BellSlashIcon weight="fill" size={18} />
              {en ? "No alert · Inbox only" : "仅收件箱 · 无提醒"}
            </div>
          </div>
          <div className="reading">
            {examples.map(({ title, time, body, reply, code, insight }, i) => (
              <article key={title} id={`email-${i}`} hidden={i !== 0}>
                <div className="subject">
                  <h3>{title}</h3>
                  <time>{time}</time>
                </div>
                <div className="insight">
                  <strong>
                    <SparkleIcon weight="fill" size={17} />
                    {en ? "AI summary" : "AI 摘要"}
                  </strong>
                  <p>
                    {code
                      ? en
                        ? "Your GitHub login code expires in 10 minutes."
                        : "GitHub 登录验证码，10 分钟内有效。"
                      : insight}
                  </p>
                </div>
                {code ? (
                  <details className="original">
                    <summary>{en ? "View original email" : "查看邮件原文"}</summary>
                    <p>{body}</p>
                  </details>
                ) : (
                  <p>{body}</p>
                )}
                {reply && (
                  <details className="reply">
                    <summary>
                      <ArrowBendUpLeftIcon weight="bold" size={18} />
                      {en ? "View AI draft" : "查看 AI 回复草稿"}
                    </summary>
                    <p>{reply}</p>
                  </details>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
