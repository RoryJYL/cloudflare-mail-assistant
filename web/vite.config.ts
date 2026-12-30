import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const STATIC_FILES = {
  "favicon.svg": "favicon.svg",
  "offline/": "offline/index.html",
  "offline/retry.js": "offline/retry.js",
  "theme-init.js": "theme-init.js",
};

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

function dashboardWorker(): Plugin {
  return {
    name: "dashboard-worker",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const template = readFileSync(r("pwa/service-worker.js"), "utf8");
      const hash = createHash("sha256").update(template);
      const files = Object.keys(bundle)
        .filter((name) => /^assets\/[^/]+\.(js|css)$/.test(name))
        .sort();
      for (const file of files) hash.update(file);
      for (const [path, source] of Object.entries(STATIC_FILES)) {
        hash.update(readFileSync(r(`public/${source}`)));
        files.push(path);
      }
      if (!template.includes("__BUILD_ID__") || !template.includes('["__STATIC_FILES__"]')) {
        this.error("The service worker template is missing its build placeholders.");
      }
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template
          .replace("__BUILD_ID__", hash.digest("hex").slice(0, 16))
          .replace(
            '["__STATIC_FILES__"]',
            JSON.stringify(files.map((file) => `/dashboard/${file}`)),
          ),
      });
    },
  };
}

export default defineConfig({
  root: r("."),
  base: "/dashboard/",
  plugins: [react(), tailwindcss(), dashboardWorker()],
  resolve: {
    alias: {
      "@": r("./src"),
      "@server": r("../src"),
    },
  },
  build: {
    outDir: r("../public/dashboard"),
    emptyOutDir: true,
    target: "es2023",
    // CSP 禁止内联脚本，关闭内联 modulepreload polyfill
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "framework",
              test: /\/node_modules\/(react|@tanstack\/)/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: { "/dashboard/api": "http://localhost:8790" },
  },
});
