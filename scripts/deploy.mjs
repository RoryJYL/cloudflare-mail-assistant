import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const key = "OUTBOUND_ENCRYPTION_KEY";
const cli = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

function wrangler(args, options = {}) {
  return execFileSync(process.execPath, [cli, ...args], { stdio: "inherit", ...options });
}

function ensureOutboundKey(target) {
  // 只检查名称。权限、网络或解析出错时必须停止，避免覆盖已有密钥。
  const json = wrangler(["secret", "list", ...target, "--format", "json"], {
    stdio: ["inherit", "pipe", "inherit"],
    encoding: "utf8",
  });
  const list = JSON.parse(json);
  if (!Array.isArray(list) || list.some((item) => typeof item?.name !== "string")) {
    throw new Error("无法确认 Worker Secret 列表，已跳过密钥初始化");
  }
  if (list.some((item) => item.name === key)) return;

  // 不将密钥写入文件、命令行参数或日志。只有部署端持有 Cloudflare 管理权限。
  wrangler(["secret", "put", key, ...target], {
    stdio: ["pipe", "inherit", "inherit"],
    input: randomBytes(32).toString("base64"),
  });
}

const args = process.argv.slice(2);
const migrate = args[0] === "--migrate";
if (migrate) args.shift();
const { values } = parseArgs({
  args,
  strict: false,
  options: {
    config: { type: "string", short: "c" },
    env: { type: "string", short: "e" },
    "env-file": { type: "string", multiple: true },
    cwd: { type: "string" },
    profile: { type: "string" },
    name: { type: "string" },
    help: { type: "boolean", short: "h" },
    version: { type: "boolean", short: "v" },
  },
});
const target = [];
for (const flag of ["config", "env", "env-file", "cwd", "profile"]) {
  for (const value of [values[flag]].flat()) {
    if (value) target.push(`--${flag}`, value);
  }
}
const simulate =
  values["dry-run"] || values.dryRun || values.help || values.version || values.temporary;
if (migrate && !simulate) wrangler(["d1", "migrations", "apply", "DB", "--remote", ...target]);

// 先发布，确保首次安装时 Worker 已存在。CI 的迁移仍由工作流控制。
wrangler(["deploy", ...args]);
if (!simulate) {
  if (values.name) target.push("--name", values.name);
  ensureOutboundKey(target);
}
