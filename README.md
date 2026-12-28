<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/brand/mail-assistant-app-icon-dark.png">
    <img alt="Cloudflare Mail" src="./assets/brand/mail-assistant-app-icon-light.png" width="96">
  </picture>

  <h1>Cloudflare Mail</h1>

  <p>
    <strong>自托管域名邮箱，AI 帮你整理来信和待办。</strong><br>
    Self-hosted email for your domain. AI turns unread mail into a to-do list.
  </p>

  <p>
    <a href="#中文">中文</a> · <a href="#english">English</a> ·
    <a href="https://cloudflare-mail.starriv.net/">体验示例邮箱</a> ·
    <a href="https://cloudflare-mail.starriv.net/en/">Try the demo</a>
  </p>

  <p>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/starriv/cloudflare-mail-assistant"><img alt="Deploy to Cloudflare" src="https://deploy.workers.cloudflare.com/button"></a>
    &nbsp;
    <a href="./DEPLOY_WITH_AI.md"><img alt="Deploy with AI" src="./public/screenshots/deploy-with-ai.svg"></a>
  </p>
</div>

## 中文

用 `hello@` 接洽合作，用 `billing@` 收账单，再给每个注册的服务分配一个地址。**多个地址共用一个收件箱，重点邮件会转到你常用的邮箱。** Cloudflare Mail 运行在你自己的 Cloudflare 账号里。你可以在网页里查看附件、管理草稿，用自己的域名回复。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/dashboard-inbox-dark-zh.png">
  <img src="./public/screenshots/dashboard-inbox-zh.png" alt="全部收件中，封面确认、续费账单、登录验证码和快递通知各自标出了关键信息" width="100%">
</picture>

### 今天先处理哪封？

摄影集下午 3 点前要定封面，网站月底才到期，纸张色卡明天送到。打开 **AI 速览**，前两件事已经列进待办，快递进度留在「了解一下」。点开待办就能回到原信，核对附件和截止时间。

速览默认汇总最近 24 小时内最多 50 封未读邮件。新邮件到达后自动更新，也可以手动刷新。登录验证码可以立即转发，不会变成待办。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/dashboard-glance-dark-zh.png">
  <img src="./public/screenshots/dashboard-glance-zh.png" alt="AI 速览把未读邮件分为需要跟进、了解一下和可略过，右侧列出两项待办和来源邮件" width="100%">
</picture>

### 看完样片，直接回复

告诉 AI「选 B 版，确认明早打样」，它会结合来信起草回复，存进草稿箱。你可以改短、调整语气或翻译成英文，核对收件人和正文后再发送。

| 查看原信与附件 | 修改回复并发送 |
| --- | --- |
| ![邮件详情中的封面样片附件和 AI 起草回复选项](./public/screenshots/dashboard-messages-zh.png) | ![回复编辑器中的 B 版确认邮件和 AI 润色选项](./public/screenshots/dashboard-compose-zh.png) |

### 哪些邮件值得提醒你？

- **重点邮件**默认以摘要卡片送到已验证的邮箱，原信作为 `.eml` 附件，过大时会分开发送。也可以只转发原信。
- **普通收件**保留订单、订阅和日常通知。需要查账或追踪包裹时，可以按金额、单号等关键信息筛选。可疑邮件可在「已拦截」里复查。
- **Telegram 提醒**按需开启。非紧急通知可以静音，验证码和高优先级来信仍会提醒。验证码默认遮挡，点按后查看。

如果某个客户的来信总要优先处理，可以为发件人单独设规则。也可以按域名或主题分流，保存前用历史邮件试跑。

<details>
<summary>查看更多界面截图 · 总览、发件箱、规则与投递设置</summary>

工作台支持简体中文、繁體中文和 English，可切换浅色与深色主题。截图中的邮件与联系人均为虚构。

| 从总览查看收信趋势 | 在发件箱查找往来记录 |
| --- | --- |
| ![总览中的每日收信趋势和分类占比](./public/screenshots/dashboard-overview-zh.png) | ![发件箱中的已发送邮件与草稿箱入口](./public/screenshots/dashboard-outbox-zh.png) |
| **按发件人、域名或主题分流** | **选择常用邮箱收到的内容** |
| ![按优先级排列的发件人和主题规则](./public/screenshots/dashboard-rules-zh.png) | ![邮件投递格式与发件人显示名称](./public/screenshots/dashboard-settings-zh.png) |

</details>

### 开始使用

准备一个由 Cloudflare 管理 DNS 的域名，启用 **Email Routing**，并验证用于接收重点邮件的常用邮箱。

**来信默认保留 30 天。** 可在工作台调整保留期，自动清理会跳过标星邮件和已发送邮件。

**需要对外回信？** Workers Free 只能向当前账号已验证的目标地址发信。给其他地址发信或回复，需要 Workers Paid，并为发件域名启用 Email Sending。详见 [Cloudflare 发信限制](https://developers.cloudflare.com/email-service/platform/limits/)。

1. **部署邮箱。** [部署到 Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/starriv/cloudflare-mail-assistant) 或使用 [AI 部署指南](./DEPLOY_WITH_AI.md)。将 `DESTINATION_ADDRESS` 设为已验证的邮箱，`SENDER_ADDRESS` 设为域名发件地址，例如 `hello@example.com`。
2. **接入来信。** 在 Email Routing 的路由规则中，把一个地址设为「发送到 Worker」，选择 `cloudflare-mail`。先从外部邮箱发一封测试邮件，确认正常后再按需开启 catch-all。
3. **打开网页邮箱。** 用 Cloudflare Access 保护 `/dashboard` 及其子路径，指定允许登录的账号。配置 `ACCESS_TEAM_DOMAIN` 和 `ACCESS_AUD` 后访问 `/dashboard/`。缺少任一项时，工作台返回 `503`，收信仍可运行。

<details>
<summary>用命令行部署或配置 Telegram</summary>

在仓库根目录使用 Node.js 24，登录 Cloudflare 后创建存储资源。

```bash
npm ci
npx wrangler login
npx wrangler d1 create mail-assistant
npx wrangler r2 bucket create mail-assistant-raw
cp -n wrangler.jsonc wrangler.local.jsonc
```

在 `wrangler.local.jsonc` 中填入 D1 返回的 `database_id` 和上面的邮箱、Access 配置，运行 `npm run deploy:local`。此命令使用本地配置，**会迁移远程 D1 并发布 Worker**。

如需 Telegram 推送，运行 `npx wrangler secret put TELEGRAM_BOT_TOKEN -c wrangler.local.jsonc`。先给机器人发一条消息，在「系统设置 → Telegram」查找会话 ID。填入 `TELEGRAM_CHAT_ID` 和工作台地址 `DASHBOARD_URL`，重新部署后开启推送并试发通知。客户端无法显示富消息时，可将 `TELEGRAM_FORMAT` 改为 `classic` 后重新部署。

</details>

<details>
<summary>数据存放、保留期限与客户端接入</summary>

- Worker 调用 Workers AI 处理邮件。D1 保存邮件索引、摘要、待办、草稿和规则，R2 保存原始邮件与附件。启用转发或 Telegram 推送后，相应内容也会送到指定邮箱或会话。
- `RETENTION_DAYS` 指定初始保留期。请勿给整个 R2 桶设置统一过期规则，以免误删标星邮件和已发送邮件的原文。
- 解析或分类失败时，Worker 会尝试转发原信。AI 速览在收信后单独生成，生成失败不影响投递。
- 自建客户端可通过 [签名 API](./docs/request-signing.md) 增量同步邮件、读取速览或发信。设备令牌可分别授权和撤销。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/architecture-zh-dark.svg">
  <img alt="域名收发、Workers AI、D1、R2 与客户端的关系" src="./public/screenshots/architecture-zh.svg" width="100%">
</picture>

</details>

---

## English

Use `hello@` for clients, `billing@` for invoices, and a different address for each service you join. **All your addresses share one inbox. Priority mail goes straight to your everyday email account.** Cloudflare Mail runs in your own Cloudflare account. Open the web app to read attachments, manage drafts, and reply from your domain.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/dashboard-inbox-dark-en.png">
  <img src="./public/screenshots/dashboard-inbox-en.png" alt="All Inbox showing a cover decision, a renewal amount, a sign-in code, and a tracking number" width="100%">
</picture>

### What needs a reply today?

Maya needs a cover choice by 3 pm. Your hosting plan expires at the end of the month. Paper samples arrive tomorrow. **AI Glance** turns the first two messages into tasks and puts the shipment under “Good to know.” Open a task to check the original email, its attachments, and the deadline.

By default, AI Glance covers up to 50 unread messages from the last 24 hours. It updates when new mail arrives, and you can refresh it yourself. Sign-in codes can reach you immediately without adding a task.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/dashboard-glance-dark-en.png">
  <img src="./public/screenshots/dashboard-glance-en.png" alt="AI Glance showing two priority messages and a to-do list with links back to each email" width="100%">
</picture>

### From proof to reply

Tell the assistant, “Let’s go with B. Ask Maya to send it to the printer tomorrow morning.” It uses the original email to write a reply and saves it to Drafts. Shorten it, change the tone, or translate it into Chinese. You review the recipients and the message before you send.

| Read the email and check the proof | Edit and send the reply |
| --- | --- |
| ![Attached cover proof and AI reply options](./public/screenshots/dashboard-messages-en.png) | ![Reply confirming cover B with AI rewrite controls](./public/screenshots/dashboard-compose-en.png) |

### Decide what gets your attention

- **Focus** sends a summary to your verified inbox with the original attached as an `.eml` file. Large originals arrive separately. You can also choose to forward just the original.
- **Inbox** keeps receipts, newsletters, and routine updates available for later. Filter for messages with amounts or tracking numbers. Review suspicious messages under **Blocked**.
- **Telegram** alerts are optional. Silence routine alerts while keeping notifications for codes and high-priority mail. Tap a masked code to reveal it.

Keep a client’s emails in Focus with a sender rule, or sort by domain or subject. Test changes on past messages before saving.

<details>
<summary>More screenshots · Overview, Outbox, rules, and delivery settings</summary>

The web app supports English, Simplified Chinese, and Traditional Chinese in light and dark themes. All messages and contacts shown here are fictional.

| Explore mail volume and categories | Find sent mail and drafts |
| --- | --- |
| ![Daily volume and category breakdown](./public/screenshots/dashboard-overview-en.png) | ![Sent messages and the Drafts tab](./public/screenshots/dashboard-outbox-en.png) |
| **Sort by sender, domain, or subject** | **Choose what gets forwarded** |
| ![Sender and subject rules in priority order](./public/screenshots/dashboard-rules-en.png) | ![Delivery formats and sender display name](./public/screenshots/dashboard-settings-en.png) |

</details>

### Get started

Use a domain with DNS on Cloudflare. Enable **Email Routing** and verify the email address where you want to receive priority mail.

**Incoming mail is kept for 30 days by default.** You can change the retention period in the dashboard. Automatic cleanup skips starred and sent messages.

**Sending mail outside your account?** Workers Free only sends to verified destination addresses in your account. To send or reply to anyone else, you need Workers Paid and Email Sending enabled for your domain. See [Cloudflare’s sending limits](https://developers.cloudflare.com/email-service/platform/limits/).

1. **Deploy the mailbox.** [Deploy to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/starriv/cloudflare-mail-assistant) or follow the [AI deployment guide](./DEPLOY_WITH_AI.md). Set `DESTINATION_ADDRESS` to your verified inbox and `SENDER_ADDRESS` to an address on your domain, such as `hello@example.com`.
2. **Route incoming mail.** In Email Routing, set one address to **Send to a Worker** and select `cloudflare-mail`. Send a test message from another account before enabling a catch-all rule.
3. **Open the web app.** Protect `/dashboard` and its subpaths with Cloudflare Access and allow the accounts that should have access. Set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`, then visit `/dashboard/`. If either value is missing, the dashboard returns `503` while incoming mail continues to work.

<details>
<summary>Deploy from the command line or set up Telegram</summary>

From the repository root, use Node.js 24 to install dependencies, sign in, and create storage.

```bash
npm ci
npx wrangler login
npx wrangler d1 create mail-assistant
npx wrangler r2 bucket create mail-assistant-raw
cp -n wrangler.jsonc wrangler.local.jsonc
```

Enter the D1 `database_id`, email addresses, and Access settings in `wrangler.local.jsonc`. Run `npm run deploy:local`. This uses your local configuration to **migrate the remote D1 database and publish the Worker**.

For Telegram, run `npx wrangler secret put TELEGRAM_BOT_TOKEN -c wrangler.local.jsonc`. Message your bot, then use **Settings → Telegram → Find Chat ID**. Set `TELEGRAM_CHAT_ID` and `DASHBOARD_URL`, redeploy, enable alerts, and send a test alert. If your client cannot display rich messages, set `TELEGRAM_FORMAT` to `classic` and redeploy.

</details>

<details>
<summary>Storage, retention, and client access</summary>

- The Worker processes mail with Workers AI. D1 stores the message index, summaries, tasks, drafts, and rules. R2 stores original messages and attachments. Forwarding and Telegram alerts share the selected content with the configured destination.
- Set the initial retention period with `RETENTION_DAYS`. Avoid bucket-wide R2 expiration rules, which could delete the originals of starred and sent messages.
- If parsing or classification fails, the Worker tries to forward the original message. AI Glance runs separately after delivery, so a failed refresh does not interrupt delivery.
- Use the [signed API](./docs/request-signing.md) to sync changes, read AI Glance, or send mail from your own app. You can scope and revoke each device token independently.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/screenshots/architecture-en-dark.svg">
  <img alt="How domain email, Workers AI, D1, R2, and clients connect" src="./public/screenshots/architecture-en.svg" width="100%">
</picture>

</details>
