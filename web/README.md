# 邮件看板

从仓库根目录执行 `npm run dev:web`。开发服务器将 `/dashboard/api` 代理到本机 8790 端口。执行 `npm run build:web` 生成 `public/dashboard/`。

安装、离线策略与浏览器回归测试见 [工作台 PWA](../docs/pwa.md)。

手机端写邮件入口的行为见 [移动端写邮件按钮](../docs/compose-button.md)。

## 更新 Glaze UI

[上游快照](https://github.com/pengtikui/glaze-ui/tree/96f113a89f96a1e7503a87058cde60e877dc83c3/public/r) 的注册表配置见 [components.json](./components.json)，许可见 [GLAZE-LICENSE](./GLAZE-LICENSE)。按需同步组件，保留以下本地适配。

- `alert-banner-card` 的默认图标使用 Phosphor，不引入 `kubai-icons-react`。
- 侧栏首次渲染时按视窗宽度选择布局，避免重复请求。保留侧栏快捷键的输入保护以及侧栏、通知的多语言标签。
- `public/theme-init.js` 与 `src/lib/theme.ts` 共同使用的 `color-scheme` 偏好。页面通过外部脚本在首次绘制前应用主题。
- 邮件业务组件和样式独立于上游主题。总览指标使用 `src/features/overview/metrics.tsx`，支持点击筛选邮件。
