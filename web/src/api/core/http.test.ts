import { describe, expect, it, vi } from "vitest";
import { isSessionExpired } from "@/lib/session";
import { holdUnsavedWork } from "@/lib/unsaved-work";
import { ApiError, isConflictError, isValidationError } from "./errors";
import { buildQueryString, createHttpClient, type HttpClientConfig } from "./http";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function clientWith(
  fetchImpl: typeof fetch,
  onUnauthorized: HttpClientConfig["onUnauthorized"] = () => "denied",
) {
  return createHttpClient({ baseUrl: "/api", fetchImpl, onUnauthorized });
}

describe("buildQueryString", () => {
  it("omits empty, null, and undefined values and encodes booleans", () => {
    expect(
      buildQueryString({
        range: "7d",
        q: "",
        action: undefined,
        cursor: null,
        escalated: true,
        quiet: false,
      }),
    ).toBe("?range=7d&escalated=1&quiet=0");
  });

  it("returns empty string when no active params exist", () => {
    expect(buildQueryString(undefined)).toBe("");
    expect(buildQueryString({ q: "", cursor: null })).toBe("");
  });
});

describe("createHttpClient", () => {
  it("does not send offline writes or replay them when the connection returns", async () => {
    const fetch = vi.fn(async () => jsonResponse({ ok: true }));
    const http = clientWith(fetch);
    vi.stubGlobal("navigator", { onLine: false });
    try {
      for (const write of [
        http.post("/send"),
        http.patch("/message"),
        http.delete("/draft"),
        http.put("/settings"),
        http.postRaw("/attachment", "data"),
      ]) {
        await expect(write).rejects.toMatchObject({ status: 0, code: "network" });
      }
      vi.stubGlobal("navigator", { onLine: true });
      await http.get("/me");
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith("/api/me", expect.objectContaining({ method: "GET" }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("sends GET with serialized params and parses JSON response", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ ok: true }));
    const client = clientWith(fetchImpl);

    const data = await client.get<{ ok: boolean }>("/stats", {
      params: { range: "7d", unused: undefined },
    });

    expect(data).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe("/api/stats?range=7d");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("same-origin");
    expect(init?.headers).toEqual({
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
    });
  });

  it("sends JSON body and Content-Type header on POST/PUT", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ deleted: 2 }));
    const client = clientWith(fetchImpl);

    const res = await client.post<{ deleted: number }>("/messages/delete", { ids: ["a", "b"] });

    expect(res).toEqual({ deleted: 2 });
    const [, init] = fetchImpl.mock.calls[0] ?? [];
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ ids: ["a", "b"] }));
    expect(init?.headers).toEqual({
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      "Content-Type": "application/json",
    });
  });

  it("handles 401/403 via onUnauthorized and throws auth ApiError", async () => {
    const onUnauthorized = vi.fn(() => "redirecting" as const);
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ error: "denied" }, 403));
    const client = clientWith(fetchImpl, onUnauthorized);

    await expect(client.get("/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      code: "auth",
    });
    expect(onUnauthorized).toHaveBeenCalledWith(403);
  });

  it("attaches parsed error bodies to 409 and 422 errors", async () => {
    const latest = { version: 2, updatedAt: "2026-01-01T00:00:00Z", updatedBy: "a@b.com" };
    const conflict = clientWith(
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ error: "conflict", latest }, 409)),
    );
    const conflictErr = await conflict.put("/rules", {}).catch((e: unknown) => e);
    expect(isConflictError(conflictErr)).toBe(true);
    if (isConflictError(conflictErr)) expect(conflictErr.body?.latest?.updatedBy).toBe("a@b.com");

    const validation = clientWith(
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          jsonResponse({ error: "invalid", issues: [{ path: "x", message: "y" }] }, 422),
        ),
    );
    const validationErr = await validation.put("/settings", {}).catch((e: unknown) => e);
    expect(isValidationError(validationErr)).toBe(true);
    if (isValidationError(validationErr)) {
      expect(validationErr.message).toBe("invalid");
      expect(validationErr.body?.issues).toHaveLength(1);
    }
  });

  it("stops waiting for a stalled read and reports a timeout", async () => {
    vi.useFakeTimers();
    try {
      const client = clientWith(
        vi.fn<typeof fetch>().mockImplementation(
          (_url, init) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(new DOMException("", "AbortError")),
              );
            }),
        ),
      );
      const result = client.get("/stats").catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(await result).toMatchObject({
        status: 0,
        code: "network",
        message: expect.stringContaining("超时"),
      });
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("throws when a 2xx response is not JSON", async () => {
    const client = clientWith(vi.fn<typeof fetch>().mockResolvedValue(new Response("nope")));
    await expect(client.get("/stats")).rejects.toMatchObject({ status: 200, code: "http" });
  });

  it("wraps network failures as ApiError and preserves AbortError", async () => {
    const network = clientWith(
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    await expect(network.get("/stats")).rejects.toMatchObject({ status: 0, code: "network" });

    const controller = new AbortController();
    const abortErr = new DOMException("Aborted", "AbortError");
    const abortable = clientWith(
      vi.fn<typeof fetch>().mockImplementation(async () => {
        controller.abort();
        throw abortErr;
      }),
    );
    const err = await abortable.get("/stats", { signal: controller.signal }).catch((e) => e);
    expect(err).toBe(abortErr);
    expect(err).not.toBeInstanceOf(ApiError);
  });
});

it("keeps the page open and asks for sign-in while work is unsaved", async () => {
  const reload = vi.fn();
  const target = Object.assign(new EventTarget(), { location: { reload } });
  vi.stubGlobal("window", target);
  const release = holdUnsavedWork();
  try {
    const client = createHttpClient({
      baseUrl: "/api",
      fetchImpl: async () => jsonResponse({}, 401),
    });
    await expect(client.post("/drafts", {})).rejects.toMatchObject({ code: "auth" });
    expect(reload).not.toHaveBeenCalled();
    expect(isSessionExpired()).toBe(true);
    await createHttpClient({ baseUrl: "/api", fetchImpl: async () => jsonResponse({}) }).get("/me");
    expect(isSessionExpired()).toBe(false);
  } finally {
    release();
    vi.unstubAllGlobals();
  }
});

it("keeps the authorization error when session storage is blocked", async () => {
  const reload = vi.fn();
  vi.stubGlobal("window", {
    location: { reload },
    get sessionStorage() {
      throw new DOMException("Storage disabled", "SecurityError");
    },
  });
  try {
    const client = createHttpClient({
      baseUrl: "/api",
      fetchImpl: async () => jsonResponse({}, 401),
    });
    await expect(client.get("/me")).rejects.toThrow("没有访问权限");
    expect(reload).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
