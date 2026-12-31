import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "vite";

const root = fileURLToPath(new URL("../..", import.meta.url));
export const OUTPUT = `${root}node_modules/.cache/dashboard-e2e`;

const VERSIONED = /\/web\/src\/(main|features\/messages\/(compose-dialog|message-detail))\.tsx$/;

function release(name: string): Plugin {
  return {
    name: "e2e-release",
    enforce: "pre",
    transform(code, id) {
      if (VERSIONED.test(id)) return `${code}\nglobalThis.__release = ${JSON.stringify(name)};\n`;
    },
  };
}

const textModules: Plugin = {
  name: "e2e-text-modules",
  enforce: "pre",
  load(id) {
    if (id.endsWith(".txt")) return `export default ${JSON.stringify(readFileSync(id, "utf8"))}`;
  },
};

export default async function buildReleases() {
  await Promise.all([
    ...["one", "two"].map((name) =>
      build({
        configFile: `${root}web/vite.config.ts`,
        logLevel: "warn",
        plugins: [release(name)],
        build: { outDir: `${OUTPUT}/${name}/dashboard`, emptyOutDir: true },
      }),
    ),
    build({
      configFile: false,
      root,
      logLevel: "warn",
      publicDir: false,
      plugins: [textModules],
      build: {
        ssr: "src/dashboard/router.ts",
        outDir: `${OUTPUT}/router`,
        emptyOutDir: true,
        rolldownOptions: { output: { entryFileNames: "router.mjs" } },
      },
    }),
  ]);
}
