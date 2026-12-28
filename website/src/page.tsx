import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr/GithubLogo";
import { GlobeIcon } from "@phosphor-icons/react/dist/ssr/Globe";
import { renderToStaticMarkup } from "react-dom/server";
import { FootnoteLink } from "./footnote-link.tsx";
import { Inbox } from "./inbox.tsx";

const repository = "https://github.com/starriv/cloudflare-mail-assistant";
const signatureGuide = `${repository}/blob/main/docs/request-signing.md`;
const deploy = `https://deploy.workers.cloudflare.com/?url=${repository}`;

function Brand() {
  return (
    <a className="brand" href="#top">
      <img width="42" height="42" alt="" src="/logo.svg" />
      Cloudflare Mail
    </a>
  );
}

function DeployLink({ en }: { en: boolean }) {
  return (
    <a href={deploy} className="button primary" target="_blank" rel="noreferrer">
      <svg viewBox="0 0 32 20" aria-hidden="true" width="25" fill="currentColor">
        <path d="M23 13H8l11-.75c2-.15 3.5.4 4-2l1.2-4a9.5 9.5 0 0 0-18 2.3 4 4 0 0 0-4.6 5A5 5 0 0 0 0 17h22l.9-2.6zM25 7.6l-1 3c-.3 1 .3 1.8 1.5 1.9L29 13l-3.7.2c-1.2.1-1.3.5-1.7 1.8l-.6 2h9c0-5-2.8-8.8-7-9.4Z" />
      </svg>
      {en ? "Deploy to Cloudflare" : "部署到 Cloudflare"}
    </a>
  );
}

function Flight() {
  return (
    <svg className="flight" viewBox="0 0 196 108" fill="none" aria-hidden="true">
      <path
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="6 7"
        d="M4 91C64 103 101 71 80 58S50 119 145 45"
      />
      <g className="plane">
        <path fill="#3873c7" d="M133 32 191 9 169 60 155 44 144 52 145 39Z" />
        <path fill="#fff" d="M133 31 191 9 145 39Z" />
        <path fill="#d5edff" d="M153 40 191 9 169 57Z" />
        <path fill="#86bafb" d="M145 39 191 9 153 40 144 52Z" />
      </g>
    </svg>
  );
}

export function renderPage(en: boolean) {
  const sendingPlanId = "sending-plan";
  const sendingQuestion = en
    ? "Do I need Workers Paid to send email?"
    : "用域名发信需要 Workers Paid 吗？";
  const features = [
    [
      "letter",
      <FootnoteLink key="domain" targetId={sendingPlanId} note={sendingQuestion}>
        {en ? "Domain email" : "域名收发"}
      </FootnoteLink>,
      en
        ? "Use a different address for each project, all in one inbox."
        : "同一域名下的多个地址，统一收发。",
    ],
    [
      "write",
      en ? "AI assistant" : "AI 读写",
      en
        ? "Find action items in unread mail. Shorten a reply or adjust its tone."
        : "汇总未读邮件，帮你精简回复、调整语气。",
    ],
    [
      "bell",
      en ? "Telegram alerts" : "Telegram 推送",
      en
        ? "Get alerts for important mail and copy codes without revealing them."
        : "重要邮件即时提醒，验证码一键复制。",
      "#demo",
    ],
    [
      "shield",
      en ? "Zero Trust" : "零信任保护",
      en
        ? "Choose who can open your dashboard with Cloudflare Access."
        : "只有通过 Cloudflare Access 身份验证的用户才能进入工作台。",
      "#zero-trust",
    ],
    [
      "api",
      en ? "Developer API" : "API 扩展",
      en
        ? "Sync your inbox, read AI summaries and send mail from your own app."
        : "在自己的应用中收发邮件、查看 AI 速览。",
      "#api",
    ],
    [
      "storage",
      en ? "Private storage" : "私有存储",
      en
        ? "Store original messages and attachments in R2 and summaries in D1."
        : "原始邮件和附件存入 R2，邮件摘要保存在 D1。",
    ],
  ] as const;
  const stepIcons = ["route", "deploy", "rules"];
  const steps = en
    ? [
        [
          "Set up email routing",
          "Enable Email Routing for your domain and verify the address that will receive forwarded mail.",
        ],
        [
          "Deploy the Worker",
          "Select “Deploy to Cloudflare”, link GitHub and enter your sender and destination addresses.",
        ],
        [
          "Route your mail",
          "Route incoming mail to the cloudflare-mail Worker. To use the dashboard, set up Cloudflare Access.",
        ],
      ]
    : [
        ["开启邮件路由", "在 Cloudflare 为域名启用 Email Routing，并验证接收转发邮件的邮箱。"],
        ["部署 Worker", "点击「部署到 Cloudflare」，关联 GitHub，填写发件地址和已验证的收件地址。"],
        [
          "设置路由规则",
          "将来信交给 cloudflare-mail Worker 处理。如需使用网页工作台，再配置 Cloudflare Access。",
        ],
      ];
  const questions = en
    ? [
        [
          "Will I get an alert for every email?",
          "No. Telegram alerts are optional and only cover priority mail. You can mute non-urgent alerts while keeping notifications for login codes and important messages.",
        ],
        [
          "How does Cloudflare Zero Trust protect the dashboard?",
          "Cloudflare Access controls who can visit /dashboard and its subpaths. The Worker verifies each request and keeps the dashboard closed until you configure both the team domain and application audience (AUD).",
          "zero-trust",
        ],
        [
          "Can I keep my current inbox?",
          "Yes. Verify your existing inbox as the destination address. By default, it receives summaries of important mail. You can also forward the original messages.",
        ],
        [
          "What if a message can’t be parsed or classified?",
          "The Worker tries to forward the original message to your verified address. AI Glance runs separately after delivery.",
        ],
        [
          "How do I customize mail sorting?",
          "Edit sender rules and prompts in the dashboard. Test them on past messages before saving, or correct a category directly in a message.",
        ],
        [
          "How long are emails kept?",
          "Incoming mail is kept for 30 days by default. Change this with RETENTION_DAYS. Automatic cleanup skips starred and sent messages.",
        ],
      ]
    : [
        [
          "每封来信都会推送吗？",
          "不会。Telegram 只推送重点邮件。开启「非紧急通知静音投递」后，验证码和高优先级邮件仍会响铃。",
        ],
        [
          "Cloudflare 零信任如何保护工作台？",
          "你可以在 Cloudflare Access 中指定谁能访问 /dashboard 及其子路径。Worker 会验证每次请求。团队域名或应用受众标识（AUD）未配置时，工作台不会开放。",
          "zero-trust",
        ],
        [
          "还能继续用原来的邮箱吗？",
          "可以。将原邮箱设为转发地址并完成验证，就能收到重点邮件的摘要。你也可以选择转发原文。",
        ],
        [
          "邮件解析或分类失败怎么办？",
          "Worker 会尝试把原邮件转发到已验证的邮箱。AI 速览在收信后单独生成，失败也不影响收信。",
        ],
        [
          "如何自定义邮件分类？",
          "在工作台调整发件人规则和提示词，保存前可以用历史邮件测试效果。也可以在邮件详情中直接纠正分类。",
        ],
        [
          "邮件会保留多久？",
          "来信默认保留 30 天，可通过 RETENTION_DAYS 调整。已标星和已发送的邮件不会被自动清理。",
        ],
      ];
  return renderToStaticMarkup(
    <>
      <div className="hero" id="top">
        <img
          alt=""
          className="landscape"
          src="/mailbox.webp"
          width="1881"
          height="836"
          fetchPriority="high"
        />
        <header className="wrap">
          <Brand />
          <div className="actions">
            <a className="language" href={en ? "/" : "/en/"} lang={en ? "zh-CN" : "en"}>
              <GlobeIcon size={19} />
              {en ? "中文" : "English"}
            </a>
            <a
              className="github"
              aria-label="GitHub"
              href={repository}
              target="_blank"
              rel="noreferrer"
            >
              <GithubLogoIcon weight="fill" size={20} />
              <span>GitHub</span>
              <ArrowUpRightIcon weight="bold" size={14} />
            </a>
          </div>
        </header>
        <div className="intro wrap">
          <h1>
            {en ? "Your domain." : "你的域名，"}
            <br />
            {en ? "Your " : "你的 "}
            <em>{en ? "AI inbox." : "AI 邮箱。"}</em>
          </h1>
          <p>
            {en ? (
              <>
                Host your inbox on Cloudflare.
                <br /> Let AI sort your mail and draft replies.
              </>
            ) : (
              <>
                AI 帮你分拣来信、列出待办、起草回复。
                <br />
                邮件存放在你的 Cloudflare 账户中。
              </>
            )}
          </p>
          <DeployLink en={en} />
        </div>
        <Flight />
      </div>
      <main>
        <section id="features" className="wrap features" aria-label={en ? "Features" : "功能亮点"}>
          {features.map(([icon, title, copy, target]) => (
            <div key={icon}>
              <img src={`/${icon}.svg`} loading="lazy" alt="" width="44" height="44" />
              <h2>
                {target ? (
                  <a className="feature-link" href={target}>
                    {title}
                    <CaretDownIcon size={15} weight="bold" />
                  </a>
                ) : (
                  title
                )}
              </h2>
              <p>{copy}</p>
            </div>
          ))}
        </section>
        <Inbox en={en} />
        <section className="wrap setup" id="deploy">
          <h2>
            {en ? (
              <>
                Set up <em>your mailbox</em>
              </>
            ) : (
              <>
                三步搭建<em>你的邮箱</em>
              </>
            )}
          </h2>
          <p>
            {en
              ? "Run your mailbox on Cloudflare without managing a server."
              : "用现有域名就能开始，无需维护服务器。"}
          </p>
          <ol>
            {steps.map(([title, copy], index) => (
              <li key={title}>
                <img
                  width="72"
                  height="72"
                  loading="lazy"
                  src={`/${stepIcons[index]}.svg`}
                  alt=""
                />
                <h3>
                  <span className="step-number" aria-hidden="true">
                    0{index + 1}
                  </span>
                  {title}
                </h3>
                <p>{copy}</p>
              </li>
            ))}
          </ol>
          <div className="deploy-actions">
            <DeployLink en={en} />
            <a
              className="text-link"
              href={`${repository}/blob/main/DEPLOY_WITH_AI.md`}
              target="_blank"
              rel="noreferrer"
            >
              {en ? "Deploy with an AI assistant" : "使用 AI 助手部署"}
              <ArrowUpRightIcon weight="bold" />
            </a>
          </div>
        </section>
        <section className="wrap" id="faq">
          <div className="faq-heading">
            <h2>{en ? "FAQ" : "常见问题"}</h2>
            <img src="/courier.webp" loading="lazy" width="216" height="156" alt="" />
          </div>
          <div>
            <details id={sendingPlanId}>
              <summary>
                {sendingQuestion}
                <CaretDownIcon size={18} weight="bold" />
              </summary>
              <p>
                {en
                  ? "With Workers Free, you can receive mail and send only to destination addresses verified in your Cloudflare account. To send or reply to other addresses, you need Workers Paid and Email Sending enabled for your domain."
                  : "Workers Free 支持收信，但只能向当前 Cloudflare 账户中已验证的目标地址发信。向其他地址发信或回复，需要 Workers Paid，并为发件域名启用 Email Sending。"}
              </p>
              <a
                className="text-link"
                href="https://developers.cloudflare.com/email-service/platform/pricing/"
                target="_blank"
                rel="noreferrer"
              >
                {en ? "Cloudflare Email Service pricing" : "查看 Cloudflare 官方定价"}
                <ArrowUpRightIcon weight="bold" />
              </a>
            </details>
            <details id="api">
              <summary>
                {en ? "How do I connect my own app?" : "如何通过 API 接入自己的应用？"}
                <CaretDownIcon size={18} weight="bold" />
              </summary>
              <p>
                {en
                  ? "Pair a device in the dashboard and choose its permissions. Each request needs a device-bound token and a signature from that device."
                  : "在工作台绑定设备，按需授予读取、修改或发信权限。每次请求都需携带令牌和设备签名。"}
              </p>
              <dl className="endpoints">
                <dt>{en ? "Sync changes" : "增量同步"}</dt>
                <dd>
                  <code>GET /api/v1/messages/sync</code>
                </dd>
                <dt>{en ? "Read AI Glance" : "读取 AI 速览"}</dt>
                <dd>
                  <code>GET /api/v1/glance</code>
                </dd>
                <dt>{en ? "Send mail" : "发送邮件"}</dt>
                <dd>
                  <code>POST /api/v1/messages/send</code>
                </dd>
              </dl>
              <a className="text-link" href={signatureGuide} target="_blank" rel="noreferrer">
                {en ? "Request signing guide" : "查看请求签名规范"}
                <ArrowUpRightIcon weight="bold" />
              </a>
            </details>
            {questions.map(([question, answer, id]) => (
              <details key={question} id={id}>
                <summary>
                  {question}
                  <CaretDownIcon size={18} weight="bold" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <span className="credit">
            {en ? "An independent project by Starriv" : "由 Starriv 独立开发"}
          </span>
          <a href={repository}>GitHub</a>
          <a href={signatureGuide}>{en ? "API signing" : "API 签名规范"}</a>
          <a href="#top" aria-label={en ? "Back to top" : "回到顶部"}>
            <ArrowUpIcon size={19} weight="bold" />
          </a>
        </div>
        <img
          className="valley"
          src="/valley.webp"
          width="2172"
          height="724"
          loading="lazy"
          alt=""
        />
      </footer>
    </>,
  );
}
