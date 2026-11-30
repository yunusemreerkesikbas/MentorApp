import { drizzle } from "drizzle-orm/node-postgres";
import type { SQL } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import type { Database } from "../../../database/drizzle";
import { forumPosts } from "../../../database/schema";
import { ForumDiscoveryRepository } from "./forum-discovery.repository";

it("qualifies the outer post ID in each interaction subquery", async () => {
  const queryBuilder = drizzle.mock();
  const select = vi.fn((fields: Parameters<typeof queryBuilder.select>[0]) => ({
    from: (table: typeof forumPosts) => ({
      where: (condition: SQL) => {
        const { sql } = queryBuilder.select(fields).from(table).where(condition).toSQL();
        expect(sql).toContain('child.parent_post_id = "forum_posts"."id"');
        expect(sql).toContain('fpr.post_id = "forum_posts"."id"');
        expect(sql).toContain('fhv.target_id = "forum_posts"."id"');
        return [{ id: "target", count: 2 }];
      },
    }),
  }));
  const tx = { execute: vi.fn(), select };
  const db = { transaction: (fn: (query: typeof tx) => unknown) => fn(tx) };
  const repository = new ForumDiscoveryRepository(db as unknown as Database);

  expect(await repository.postInteractionCounts(["target"])).toEqual(new Map([["target", 2]]));
});
