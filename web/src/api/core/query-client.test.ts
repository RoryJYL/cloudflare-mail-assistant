import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./errors";
import { createQueryClient, MAX_QUERY_RETRIES } from "./query-client";

describe("createQueryClient", () => {
  it("rejects offline mutations immediately and does not replay on reconnect", async () => {
    const client = createQueryClient();
    const write = vi.fn().mockRejectedValue(new ApiError("offline", 0));
    const mutation = client.getMutationCache().build(client, { mutationFn: write });
    const previous = onlineManager.isOnline();
    try {
      onlineManager.setOnline(false);
      const result = mutation.execute(undefined);
      expect(mutation.state.isPaused).toBe(false);
      await expect(result).rejects.toMatchObject({ code: "network" });
      onlineManager.setOnline(true);
      await client.resumePausedMutations();
      expect(write).toHaveBeenCalledTimes(1);
    } finally {
      onlineManager.setOnline(previous);
      client.clear();
    }
  });

  it("settles an offline read instead of leaving it paused", async () => {
    const previous = onlineManager.isOnline();
    vi.stubGlobal("navigator", { onLine: false });
    try {
      onlineManager.setOnline(false);
      const read = vi.fn().mockRejectedValue(new ApiError("offline", 0));
      await expect(
        createQueryClient().fetchQuery({ queryKey: ["mail"], queryFn: read }),
      ).rejects.toMatchObject({ code: "network" });
      expect(read).toHaveBeenCalledTimes(1);
    } finally {
      onlineManager.setOnline(previous);
      vi.unstubAllGlobals();
    }
  });

  it("retries 5xx/network errors up to MAX_QUERY_RETRIES and skips 4xx", () => {
    const retry = createQueryClient().getDefaultOptions().queries?.retry;
    expect(typeof retry).toBe("function");
    if (typeof retry !== "function") return;

    expect(retry(0, new ApiError("bad request", 400))).toBe(false);
    expect(retry(0, new ApiError("conflict", 409))).toBe(false);
    expect(retry(0, new ApiError("server error", 500))).toBe(true);
    expect(retry(MAX_QUERY_RETRIES - 1, new ApiError("network", 0))).toBe(true);
    expect(retry(MAX_QUERY_RETRIES, new ApiError("network", 0))).toBe(false);
  });
});
