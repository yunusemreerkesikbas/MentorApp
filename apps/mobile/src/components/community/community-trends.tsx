import { useQuery } from "@tanstack/react-query";
import { getForumTrends } from "../../lib/forum-api.js";

export function useForumTrends(limit: number, enabled = true) {
  return useQuery({
    queryKey: ["forum", "trends", "relevant", limit],
    queryFn: () => getForumTrends("relevant", limit),
    enabled,
  });
}
