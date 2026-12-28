# Cloudflare Mail 官网

[中文首页](https://cloudflare-mail.starriv.net/) 和 [英文首页](https://cloudflare-mail.starriv.net/en/) 共用一个 Cloudflare Pages 项目，独立于邮箱 Worker 和工作台。

在仓库根目录安装依赖后使用以下命令。

| 命令                   | 用途                         |
| ---------------------- | ---------------------------- |
| `npm run dev:site`     | 本地开发，默认使用 5174 端口 |
| `npm run build:site`   | 生成 `website/dist`          |
| `npm run preview:site` | 本地预览上次构建             |

Vite 构建时用 React 渲染 `src/page.tsx` 和 `src/inbox.tsx`，浏览器只加载 `src/main.ts` 中的功能详情跳转、示例邮件切换、模拟推送和验证码复制逻辑。两种语言的页面元信息在对应的 `index.html` 中维护。示例邮件全部为虚构数据，不请求邮箱、Telegram 或模型服务。

## 自动发布

[CI/CD](../.github/workflows/ci-cd.yml) 会在 PR 中检查和构建官网。推送到 `main` 后，检查通过才会发布。

- 修改 `website/` 会把 `website/dist` 发布到 Pages 项目 `cloudflare-mail-assistant`。只改官网不会部署邮箱 Worker 或执行 D1 迁移。
- 修改 `package-lock.json` 或 `.node-version` 会同时发布官网和 Worker。
- 如需单独重发官网，在 GitHub Actions 的 CI/CD 页面选择 **Run workflow**，分支选 `main`，目标选 `website`。

发布使用仓库密钥 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_PAGES_API_TOKEN`。未设置专用令牌时使用 `CLOUDFLARE_API_TOKEN`。令牌需要目标账户的 Cloudflare Pages 编辑权限。
