import { QueryClient } from "@tanstack/react-query";
import { isRetryableApiError } from "./errors";

export const MAX_QUERY_RETRIES = 2;

function isOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      mutations: { networkMode: "always", retry: false },
      queries: {
        networkMode: "always",
        staleTime: 30_000,
        refetchOnMount: (query) => query.state.data === undefined || isOnline(),
        refetchOnReconnect: true,
        refetchOnWindowFocus: isOnline,
        retry: (failureCount, error) =>
          isOnline() && isRetryableApiError(error) && failureCount < MAX_QUERY_RETRIES,
      },
    },
  });
}

export const queryClient = createQueryClient();
