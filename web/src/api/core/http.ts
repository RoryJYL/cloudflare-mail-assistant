import i18n from "@/i18n";
import { confirmSession, handleUnauthorized, type UnauthorizedOutcome } from "@/lib/session";
import { ApiError, extractErrorMessage, statusToErrorCode } from "./errors";

export const API_BASE = "/dashboard/api";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  params?: QueryParams | undefined;
  body?: unknown;
  rawBody?: BodyInit | undefined;
  headers?: Record<string, string> | undefined;
  signal?: AbortSignal | undefined;
  keepalive?: boolean | undefined;
}

type ReadOptions = Omit<RequestOptions, "body" | "rawBody">;

export interface HttpClientConfig {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  onUnauthorized?: (status: 401 | 403) => UnauthorizedOutcome;
}

export interface HttpClient {
  url: (path: string, params?: QueryParams) => string;
  get: <T>(path: string, options?: ReadOptions) => Promise<T>;
  post: <T>(path: string, body?: unknown, options?: ReadOptions) => Promise<T>;
  put: <T>(path: string, body?: unknown, options?: ReadOptions) => Promise<T>;
  patch: <T>(path: string, body?: unknown, options?: ReadOptions) => Promise<T>;
  delete: <T>(path: string, options?: ReadOptions) => Promise<T>;
  postRaw: <T>(path: string, rawBody: BodyInit, options?: ReadOptions) => Promise<T>;
}

const READ_TIMEOUT_MS = 30_000;
const WRITE_TIMEOUT_MS = 120_000;
const UPLOAD_TIMEOUT_MS = 300_000;
const KEEPALIVE_LIMIT_BYTES = 60_000;

function requestSignal(limit: number, caller?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort(caller?.reason);
  const timer = setTimeout(() => controller.abort(), limit);
  if (caller?.aborted) abort();
  else caller?.addEventListener("abort", abort, { once: true });
  return {
    signal: controller.signal,
    release() {
      clearTimeout(timer);
      caller?.removeEventListener("abort", abort);
    },
  };
}

function parseJson<T>(payload: string): T | null {
  try {
    return JSON.parse(payload) as T;
  } catch {
    return null;
  }
}

/** 跳过空字符串、null、undefined；布尔值编码为 1/0 */
export function buildQueryString(params?: QueryParams): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const fetchFn = config.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const onUnauthorized = config.onUnauthorized ?? handleUnauthorized;

  const url = (path: string, params?: QueryParams) =>
    `${config.baseUrl}${path}${buildQueryString(params)}`;

  const request = async <T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> => {
    if (method !== "GET" && typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new ApiError(i18n.t("errors.offline"), 0, "network");
    }
    const hasJsonBody = options.body !== undefined;
    const hasRawBody = options.rawBody !== undefined;
    const json = hasJsonBody ? JSON.stringify(options.body) : "";
    const keepalive = options.keepalive && new Blob([json]).size <= KEEPALIVE_LIMIT_BYTES;
    const limit =
      method === "GET" ? READ_TIMEOUT_MS : hasRawBody ? UPLOAD_TIMEOUT_MS : WRITE_TIMEOUT_MS;
    const { signal, release } = requestSignal(limit, options.signal);

    let res: Response;
    let body: T | null;
    try {
      res = await fetchFn(url(path, options.params), {
        method,
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
          ...(hasJsonBody ? { "Content-Type": "application/json" } : {}),
          ...(options.headers ?? {}),
        },
        credentials: "same-origin",
        signal,
        ...(keepalive ? { keepalive } : {}),
        ...(hasJsonBody ? { body: json } : hasRawBody ? { body: options.rawBody } : {}),
      });
      const payload = await res.text();
      body = parseJson<T>(payload);
    } catch (err) {
      if (options.signal?.aborted) throw err;
      throw new ApiError(
        i18n.t(signal.aborted ? "errors.timeout" : "errors.network"),
        0,
        "network",
      );
    } finally {
      release();
    }

    if (res.status === 401 || res.status === 403) {
      throw new ApiError(
        i18n.t(`errors.session.${onUnauthorized(res.status)}`),
        res.status,
        "auth",
      );
    }
    confirmSession();

    if (!res.ok || body === null) {
      throw new ApiError(
        extractErrorMessage(body, res.status),
        res.status,
        statusToErrorCode(res.status),
        body,
      );
    }
    return body;
  };

  return {
    url,
    get: <T>(path: string, options?: ReadOptions) => request<T>("GET", path, options),
    post: <T>(path: string, body?: unknown, options?: ReadOptions) =>
      request<T>("POST", path, { ...options, body }),
    put: <T>(path: string, body?: unknown, options?: ReadOptions) =>
      request<T>("PUT", path, { ...options, body }),
    patch: <T>(path: string, body?: unknown, options?: ReadOptions) =>
      request<T>("PATCH", path, { ...options, body }),
    delete: <T>(path: string, options?: ReadOptions) => request<T>("DELETE", path, options),
    postRaw: <T>(path: string, rawBody: BodyInit, options?: ReadOptions) =>
      request<T>("POST", path, { ...options, rawBody }),
  };
}

export const http = createHttpClient({ baseUrl: API_BASE });
