import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { PAGE_PATH } from "./url-state";

const origin = "https://mail.example";
const offline = "/dashboard/offline/";
const asset = "/dashboard/assets/index-test1234.js";
const prefix = "cloudflare-mail-dashboard-";
const name = `${prefix}current`;
const template = readFileSync("web/pwa/service-worker.js", "utf8")
  .replace("__BUILD_ID__", "current")
  .replace('["__STATIC_FILES__"]', JSON.stringify([asset, offline]));

function memoryCaches(names: string[] = []) {
  const stores = new Map(names.map((key) => [key, new Map<string, Response>()]));
  const put = vi.fn(async (key: string, store: Map<string, Response>, response: Response) => {
    store.set(key, response);
  });
  return {
    stores,
    put,
    keys: async () => [...stores.keys()],
    has: async (key: string) => stores.has(key),
    delete: vi.fn(async (key: string) => stores.delete(key)),
    match: vi.fn(async (path: string, { cacheName }: { cacheName: string }) =>
      stores.get(cacheName)?.get(path)?.clone(),
    ),
    open: async (key: string) => {
      const store = stores.get(key) ?? new Map<string, Response>();
      stores.set(key, store);
      return { put: (path: string, response: Response) => put(path, store, response) };
    },
  };
}

function harness(existing: string[] = []) {
  type Hook = (event: unknown) => void;
  const hooks = new Map<string, Hook>();
  const caches = memoryCaches(existing);
  const fetch = vi.fn(async (request: Request) => {
    const page = request.url.endsWith(offline);
    const response = new Response(page ? "<body data-offline>" : "// bundle", {
      headers: { "content-type": page ? "text/html" : "text/javascript" },
    });
    return Object.defineProperty(response, "type", { value: "basic" });
  });
  const claim = vi.fn();
  const skipWaiting = vi.fn();
  const enablePreload = vi.fn(async () => {});
  runInNewContext(template, {
    self: {
      location: { origin },
      clients: { claim },
      registration: { navigationPreload: { enable: enablePreload } },
      skipWaiting,
      addEventListener: (key: string, hook: Hook) => hooks.set(key, hook),
    },
    URL,
    Response,
    fetch,
    caches,
    Request: class extends Request {
      constructor(path: string, init: RequestInit) {
        super(new URL(path, origin), init);
      }
    },
  });
  function fire(type: string, params: object = {}) {
    let result: Promise<Response> | undefined;
    const capture = (promise: Promise<Response>) => {
      result = promise;
    };
    hooks.get(type)?.({ respondWith: capture, waitUntil: capture, ...params });
    return result;
  }
  function request(path: string, mode = "navigate", method = "GET", headers: HeadersInit = {}) {
    return fire("fetch", {
      request: { url: new URL(path, origin).href, mode, method, headers: new Headers(headers) },
    });
  }
  return { caches, fetch, claim, skipWaiting, enablePreload, fire, request };
}

describe("dashboard service worker", () => {
  it("activates a validated build and keeps recent releases for open windows", async () => {
    const earlier = ["a", "b", "c"].map((id) => prefix + id);
    const { fire, fetch, caches, skipWaiting, claim, enablePreload } = harness([
      "another-app",
      ...earlier,
    ]);
    await fire("install");
    expect(fetch.mock.calls.map(([request]) => request.url).sort()).toEqual([
      origin + asset,
      origin + offline,
    ]);
    for (const [request] of fetch.mock.calls) {
      expect(request.redirect).toBe("error");
      expect(request.credentials).toBe("same-origin");
    }
    expect(skipWaiting).toHaveBeenCalledOnce();
    await fire("activate");
    expect([...caches.stores.keys()]).toEqual(["another-app", ...earlier.slice(1), name]);
    expect(enablePreload).toHaveBeenCalledOnce();
    expect(claim).toHaveBeenCalledOnce();
  });

  it("serves files of an earlier release and reuses them when installing", async () => {
    const { fire, fetch, caches, request } = harness([`${prefix}old`]);
    const removed = "/dashboard/assets/compose-old12345.js";
    caches.stores.get(`${prefix}old`)?.set(removed, new Response("old editor"));
    caches.stores.get(`${prefix}old`)?.set(asset, new Response("shared"));
    await fire("install");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await (await request(removed, "cors"))?.text()).toBe("old editor");
    expect(await (await request(asset, "cors"))?.text()).toBe("shared");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("tells a window whether it runs the active release", () => {
    const { fire } = harness();
    const compare = (files: string[]) => {
      const port = { postMessage: vi.fn() };
      fire("message", { data: { type: "COMPARE_RELEASE", files }, ports: [port] });
      return port.postMessage.mock.calls[0]?.[0];
    };
    expect(compare([asset])).toBe(true);
    expect(compare([asset, "/dashboard/assets/index-old12345.js"])).toBe(false);
  });

  it("requests the protected manifest with same-origin credentials and never stores it", async () => {
    const { fire, fetch, caches } = harness();
    const url = `${origin}/dashboard/manifest.webmanifest`;
    const request = { url, destination: "manifest", method: "GET", headers: new Headers() };
    const denied = new Response(null, { status: 403 });
    fetch.mockResolvedValueOnce(denied);
    expect(await fire("fetch", { request })).toBe(denied);
    expect(fetch).toHaveBeenCalledWith(url, {
      credentials: "same-origin",
      redirect: "error",
      cache: "no-cache",
    });
    expect(caches.match).not.toHaveBeenCalled();
    expect(caches.put).not.toHaveBeenCalled();
  });

  it("discards login HTML and removes an incomplete cache", async () => {
    const { fire, fetch, caches, skipWaiting } = harness();
    fetch.mockResolvedValueOnce(
      new Response("Sign in", { headers: { "Content-Type": "text/html" } }),
    );
    await expect(fire("install")).rejects.toThrow("Unexpected static response");
    expect(caches.stores.size).toBe(0);
    caches.put.mockRejectedValueOnce(new Error("quota"));
    await expect(fire("install")).rejects.toThrow("quota");
    expect(caches.stores.size).toBe(0);
    expect(skipWaiting).not.toHaveBeenCalled();
  });

  it("treats a release restored by a rollback as the most recent one", async () => {
    const later = ["b", "c"].map((id) => prefix + id);
    const { fire, caches } = harness([name, ...later]);
    caches.stores.get(name)?.set(asset, new Response("restored"));
    await fire("install");
    await fire("activate");
    expect([...caches.stores.keys()]).toEqual([...later, name]);
    expect(await caches.stores.get(name)?.get(asset)?.text()).toBe("restored");
  });

  it("never intercepts writes, mailbox data, unlisted files or partial content", () => {
    const { request, fetch, caches } = harness();
    for (const path of [
      "/dashboard/api/me",
      "/dashboard/api/mailbox/messages/123/raw",
      "/dashboard/api/mailbox/attachments/1",
      "/api/v1/messages",
      "https://other.example/dashboard/",
      `${asset}?user=1`,
      PAGE_PATH.messages,
      offline,
    ]) {
      expect(request(path, "cors")).toBeUndefined();
    }
    expect(request(asset, "cors", "GET", { Range: "bytes=0-4" })).toBeUndefined();
    expect(request(PAGE_PATH.messages, "navigate", "POST")).toBeUndefined();
    expect(caches.match).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("only replaces network and gateway failures on known pages", async () => {
    const { fire, request, fetch, caches } = harness();
    await fire("install");
    const writes = caches.put.mock.calls.length;
    for (const status of [302, 401, 403, 500, 503]) {
      const response = new Response("Access", { status });
      fetch.mockResolvedValueOnce(response);
      expect(await request(PAGE_PATH.messages)).toBe(response);
    }
    fetch.mockResolvedValueOnce(new Response("Gateway", { status: 502 }));
    expect(await (await request(PAGE_PATH.messages))?.text()).toContain("data-offline");
    fetch.mockRejectedValue(new TypeError("offline"));
    for (const page of Object.values(PAGE_PATH)) {
      expect(await (await request(`${page}?q=private`))?.text()).toContain("data-offline");
    }
    await expect(request("/dashboard/api/mailbox/messages/1/raw")).rejects.toThrow("offline");
    expect(caches.put).toHaveBeenCalledTimes(writes);
  });
});

describe("offline reconnect", () => {
  it("backs off, stops after a bounded number of attempts and never exposes the URL", async () => {
    vi.useFakeTimers();
    try {
      const events = new EventTarget();
      const page = Object.assign(new EventTarget(), {
        hidden: false,
        documentElement: {},
        querySelector: () => new EventTarget(),
      });
      const fetch = vi.fn().mockRejectedValue(new TypeError("offline"));
      const reload = vi.fn();
      runInNewContext(readFileSync("web/public/offline/retry.js", "utf8"), {
        window: events,
        document: page,
        navigator: { languages: ["zh-CN"] },
        localStorage: { getItem: () => null },
        location: { pathname: PAGE_PATH.messages, search: "?q=private", reload },
        performance: { getEntriesByType: () => [{ type: "navigate" }] },
        AbortController,
        fetch,
        setTimeout,
        clearTimeout,
      });
      await vi.runAllTimersAsync();
      expect(fetch).toHaveBeenCalledTimes(10);
      expect(reload).not.toHaveBeenCalled();

      page.hidden = true;
      page.dispatchEvent(new Event("visibilitychange"));
      await vi.runAllTimersAsync();
      expect(fetch).toHaveBeenCalledTimes(10);

      page.hidden = false;
      fetch
        .mockResolvedValueOnce(new Response(null, { status: 502 }))
        .mockResolvedValueOnce(new Response(null, { status: 403 }));
      events.dispatchEvent(new Event("online"));
      page.dispatchEvent(new Event("visibilitychange"));
      await vi.runAllTimersAsync();
      expect(fetch).toHaveBeenCalledTimes(12);
      for (const [url, options] of fetch.mock.calls) {
        expect(url).toBe("/dashboard/");
        expect(options).toMatchObject({ method: "HEAD", cache: "no-store", redirect: "manual" });
      }
      expect(reload).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
