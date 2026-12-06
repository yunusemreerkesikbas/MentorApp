import type { QueryClient } from "@tanstack/react-query";

export const APP_AVAILABILITY_QUERY_KEY = ["app", "availability"] as const;

/** Drops one account's cached data. The public availability query stays: the entry gate waits on it. */
export function clearSessionCache(queryClient: QueryClient): void {
  // Removing it mid-flight orphans its mounted observer, which then reports loading forever.
  queryClient.removeQueries({
    predicate: ({ queryKey }) =>
      queryKey.length !== APP_AVAILABILITY_QUERY_KEY.length ||
      APP_AVAILABILITY_QUERY_KEY.some((part, index) => queryKey[index] !== part),
  });
  queryClient.getMutationCache().clear();
}
