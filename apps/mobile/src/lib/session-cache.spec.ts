import assert from "node:assert/strict";
import { it } from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { APP_AVAILABILITY_QUERY_KEY, clearSessionCache } from "./session-cache.ts";

it("lets the startup availability fetch finish when the session is cleared mid-flight", async () => {
  const client = new QueryClient();
  let resolve!: (value: { social: boolean }) => void;
  const observer = new QueryObserver(client, {
    queryKey: APP_AVAILABILITY_QUERY_KEY,
    queryFn: () => new Promise<{ social: boolean }>((r) => { resolve = r; }),
  });
  const results: Array<{ isLoading: boolean; data: unknown }> = [];
  const unsubscribe = observer.subscribe((result) => results.push({ isLoading: result.isLoading, data: result.data }));
  client.setQueryData(["users", "me"], { id: "u1" });

  clearSessionCache(client); // no stored session at cold start
  resolve({ social: true });
  await new Promise((r) => setTimeout(r, 0));

  assert.deepEqual(results.at(-1), { isLoading: false, data: { social: true } });
  assert.equal(client.getQueryData(["users", "me"]), undefined);
  unsubscribe();
  client.clear();
});
