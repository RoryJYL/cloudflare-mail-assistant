const prefix = "cloudflare-mail-dashboard-";
const cacheName = `${prefix}__BUILD_ID__`;
const files = new Set(["__STATIC_FILES__"]);
const offline = "/dashboard/offline/";
const assets = "/dashboard/assets/";
const retainedReleases = 2;
const pages = new Set(
  ["", "messages", "sent", "glance", "settings", "rules"].map((page) => `/dashboard/${page}`),
);

async function releases() {
  return (await caches.keys()).filter((key) => key.startsWith(prefix));
}

async function stored(path) {
  try {
    const current = await caches.match(path, { cacheName });
    if (current || !path.startsWith(assets)) return current;
    for (const name of await releases()) {
      const earlier = await caches.match(path, { cacheName: name });
      if (earlier) return earlier;
    }
  } catch {}
  return undefined;
}

async function isExpected(path, response) {
  if (response.redirected || response.status !== 200 || response.type !== "basic") return false;
  const mime = response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (path === offline) {
    return mime === "text/html" && (await response.clone().text()).includes("data-offline");
  }
  if (path.endsWith(".css")) return mime === "text/css";
  if (path.endsWith(".svg")) return mime === "image/svg+xml";
  return mime === "text/javascript" || mime === "application/javascript";
}

async function load(path) {
  if (path.startsWith(assets)) {
    const reusable = await stored(path);
    if (reusable) return reusable;
  }
  const response = await fetch(
    new Request(path, {
      credentials: "same-origin",
      redirect: "error",
      cache: path.startsWith(assets) ? "default" : "no-cache",
    }),
  );
  if (!(await isExpected(path, response))) {
    throw new Error(`Unexpected static response for ${path}`);
  }
  return response;
}

async function install() {
  const paths = Array.from(files);
  const responses = await Promise.all(paths.map(load));
  if (await caches.has(cacheName)) {
    await Promise.all(
      responses.map(async (response, index) => {
        responses[index] = new Response(await response.arrayBuffer(), response);
      }),
    );
    await caches.delete(cacheName);
  }
  const cache = await caches.open(cacheName);
  const writes = await Promise.allSettled(
    responses.map((response, index) => cache.put(paths[index], response)),
  );
  const failure = writes.find((result) => result.status === "rejected");
  if (failure) {
    await caches.delete(cacheName);
    throw failure.reason;
  }
  await self.skipWaiting();
}

async function activate() {
  const earlier = (await releases()).filter((key) => key !== cacheName);
  await Promise.all(earlier.slice(0, -retainedReleases).map((key) => caches.delete(key)));
  await self.registration.navigationPreload?.enable().catch(() => {});
  await self.clients.claim();
}

function isGatewayFailure({ status }) {
  return status === 502 || status === 504 || (status >= 520 && status <= 530);
}

async function navigate(event, recoverable) {
  try {
    const response = (await event.preloadResponse) ?? (await fetch(event.request));
    if (!recoverable || !isGatewayFailure(response)) return response;
    return (await stored(offline)) ?? response;
  } catch (error) {
    const fallback = recoverable && (await stored(offline));
    if (fallback) return fallback;
    throw error;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "COMPARE_RELEASE" || !Array.isArray(event.data.files)) return;
  event.ports[0]?.postMessage(event.data.files.every((path) => files.has(path)));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("Range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(navigate(event, pages.has(url.pathname)));
  } else if (
    request.destination === "manifest" &&
    url.pathname === "/dashboard/manifest.webmanifest" &&
    !url.search
  ) {
    event.respondWith(
      fetch(url.href, { credentials: "same-origin", redirect: "error", cache: "no-cache" }),
    );
  } else if (
    !url.search &&
    url.pathname !== offline &&
    (files.has(url.pathname) || url.pathname.startsWith(assets))
  ) {
    event.respondWith(stored(url.pathname).then((hit) => hit ?? fetch(request)));
  }
});
