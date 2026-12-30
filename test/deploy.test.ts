import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// 独立工作目录只含模拟 CLI，测试永远不会加载用户的 Wrangler 配置或访问 Cloudflare。
const root = mkdtempSync(join(tmpdir(), "mail-deploy-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
mkdirSync(join(root, "scripts"));
mkdirSync(join(root, "node_modules/wrangler/bin"), { recursive: true });
copyFileSync("scripts/deploy.mjs", join(root, "scripts/deploy.mjs"));
copyFileSync("scripts/dev-key.mjs", join(root, "scripts/dev-key.mjs"));
writeFileSync(
  join(root, "node_modules/wrangler/bin/wrangler.js"),
  `
const fs = require("node:fs");
const list = fs.readFileSync("list.json","utf8");
const args = process.argv.slice(2);
const action = args.slice(0,2).join(" ");
if (action === "secret list") {
  if (list === "denied") process.exit(1);
  console.log(list);
} else {
  console.log(args.join(" "));
  if (args[0] === "deploy" && list === "deploy-failed") process.exit(1);
  if (action === "secret put") {
    const value = fs.readFileSync(0,"utf8");
    if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) process.exit(1);
  }
}
`,
);

function run(args: string[], list = "[]") {
  writeFileSync(join(root, "list.json"), list);
  return spawnSync(process.execPath, ["scripts/deploy.mjs", ...args], {
    cwd: root,
    encoding: "utf8",
  });
}

describe("部署时初始化发信密钥", () => {
  it("本地开发仅补齐已启用看板的 .dev.vars，重启时复用密钥", () => {
    const path = join(root, ".dev.vars");
    const start = () => {
      const result = spawnSync(process.execPath, ["scripts/dev-key.mjs"], {
        cwd: root,
        encoding: "utf8",
      });
      expect(result.status).toBe(0);
      expect(result.stdout).toBe("");
    };
    start();
    expect(existsSync(path)).toBe(false);
    writeFileSync(path, "# DEV_ACCESS_EMAIL=me@example.org");
    start();
    expect(readFileSync(path, "utf8")).not.toContain("OUTBOUND_ENCRYPTION_KEY");
    const initial = "DEV_ACCESS_EMAIL=me@example.org\nTELEGRAM_BOT_TOKEN=fake";
    writeFileSync(path, initial);
    start();
    const first = readFileSync(path, "utf8");
    expect(first.startsWith(initial)).toBe(true);
    expect(first).toMatch(/\nOUTBOUND_ENCRYPTION_KEY=[A-Za-z0-9+/]{43}=\n$/);
    start();
    expect(readFileSync(path, "utf8")).toBe(first);
  });

  it("迁移并部署到指定目标后，通过标准输入创建独立的 32 字节密钥", () => {
    const result = run(
      ["--migrate", "-c", "wrangler.local.jsonc", "-e", "test", "--name", "app"],
      '[{"name":"TELEGRAM_BOT_TOKEN"}]',
    );
    expect(result.status).toBe(0);
    expect(result.stdout.trim().split("\n")).toEqual([
      "d1 migrations apply DB --remote --config wrangler.local.jsonc --env test",
      "deploy -c wrangler.local.jsonc -e test --name app",
      "secret put OUTBOUND_ENCRYPTION_KEY --config wrangler.local.jsonc --env test --name app",
    ]);
    expect(result.stderr).toBe("");
  });

  it("CI 不重复迁移或替换已存在的密钥", () => {
    const result = run(["-c", "wrangler.ci.jsonc"], '[{"name":"OUTBOUND_ENCRYPTION_KEY"}]');
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("deploy -c wrangler.ci.jsonc");
  });

  it("dry-run 不修改数据库或读写 Secret", () => {
    const result = run(["--migrate", "--dry-run"], "denied");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("deploy --dry-run");
  });

  it.each(["denied", "invalid-json", "{}", "[{}]", "deploy-failed"])(
    "部署或查询异常时不覆盖密钥 (%s)",
    (response) => {
      const result = run([], response);
      expect(result.status).not.toBe(0);
      expect(result.stdout).not.toContain("secret put");
    },
  );
});
