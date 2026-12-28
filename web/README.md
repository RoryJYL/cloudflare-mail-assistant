# 邮件看板

从仓库根目录执行 `npm run dev:web`。开发服务器将 `/dashboard/api` 代理到本机 8790 端口。执行 `npm run build:web` 生成 `public/dashboard/`。

## 更新 Glaze UI

[上游快照](https://github.com/pengtikui/glaze-ui/tree/96f113a89f96a1e7503a87058cde60e877dc83c3/public/r) 的注册表配置见 [components.json](./components.json)，许可见 [GLAZE-LICENSE](./GLAZE-LICENSE)。按需同步组件，保留以下本地适配。

- 侧栏快捷键的输入保护以及侧栏、通知的多语言标签。
- `public/theme-init.js` 与 `src/lib/theme.ts` 共同使用的 `color-scheme` 偏好。页面通过外部脚本在首次绘制前应用主题。
- 邮件业务组件和样式独立于上游主题。总览指标使用 `src/features/overview/metrics.tsx`，支持点击筛选邮件。
