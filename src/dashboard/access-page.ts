import { withHeaders } from "./http";

// The app bundle is protected too. Keep this response static and never echo
// the request URL, identity or mailbox data into an unauthenticated page.
export function accessRequiredPage(request: Request): Response {
  const language = request.headers.get("accept-language")?.split(/[,;]/)[0]?.toLowerCase() ?? "";
  const [lang, title, detail, retry] = language.startsWith("en")
    ? [
        "en",
        "Sign in to open your mailbox",
        "Cloudflare Access could not verify your session. Try again. If prompted, sign in with an authorized account.",
        "Try again",
      ]
    : /^zh-(tw|hk|hant)/.test(language)
      ? [
          "zh-Hant",
          "請重新登入信箱",
          "Cloudflare Access 無法驗證目前的登入狀態。請重試，若出現登入提示，請使用有權限的帳號登入。",
          "重試",
        ]
      : [
          "zh-Hans",
          "请重新登录邮箱",
          "Cloudflare Access 未能验证当前登录状态。请重试，如出现登录提示，请使用有访问权限的账号登录。",
          "重试",
        ];
  const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Cloudflare Mail</title>
<style>
:root{color-scheme:light dark;font:16px/1.6 system-ui,sans-serif}
body{display:grid;place-items:center;margin:0;min-height:100dvh;background:light-dark(#f4f5fa,#15161b)}
main{max-width:26rem;margin:1rem;padding:clamp(1.25rem,5vw,2rem);border-radius:1.5rem;background:light-dark(white,#23242c)}
h1{font-size:1.4rem;margin:.5rem 0}p{margin:0 0 1.5rem}
a{display:inline-block;border-radius:2rem;background:#5346bb;color:#fff;font-weight:600;padding:.65rem 1.4rem;text-decoration:none}a:focus-visible{outline-offset:4px}
</style><main><strong>Cloudflare Mail</strong><h1>${title}</h1><p>${detail}</p><a href="">${retry}</a></main></html>`;
  return withHeaders(new Response(html, { status: 403 }), {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  });
}
