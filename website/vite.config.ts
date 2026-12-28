import { resolve } from "node:path";
import { defineConfig } from "vite";
import { renderPage } from "./src/page.tsx";

const root = import.meta.dirname;

export default defineConfig({
  root,
  appType: "mpa",
  server: { port: 5174 },
  build: {
    rolldownOptions: {
      input: [resolve(root, "index.html"), resolve(root, "en/index.html")],
    },
  },
  plugins: [
    {
      name: "render-site",
      transformIndexHtml: {
        order: "pre",
        handler(html, ctx) {
          const english = ctx.filename.endsWith("en/index.html");
          return html.replace("<!--page-->", () => renderPage(english));
        },
      },
    },
  ],
});
