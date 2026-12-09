import { describe, expect, it, vi } from "vitest";
import { ArticlePublished, ArticleUpdated } from "../../content/domain/content.events";
import { AI_EMBED_JOB } from "../domain/ai.constants";
import { EmbeddingService } from "./embedding.service";
import { ArticleEmbeddingListener } from "./article-embedding.listener";

describe("ArticleEmbeddingListener", () => {
  it("skips publish, update and admin backfill while pilot indexing is off", async () => {
    const config = { get: () => "false" };
    const queue = { enqueue: vi.fn() };
    const content = { listPublishedNeedingEmbedding: vi.fn() };
    const listener = new ArticleEmbeddingListener(queue as never, config as never);
    await listener.onPublished(new ArticlePublished("1", "published", "KPSS"));
    await listener.onUpdated(new ArticleUpdated("1", "updated", "KPSS"));
    const backfill = new EmbeddingService(queue as never, content as never, config as never);
    await expect(backfill.enqueueBackfill()).resolves.toEqual({ enqueued: 0 });
    expect(content.listPublishedNeedingEmbedding).not.toHaveBeenCalled();
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it.each([
    new ArticlePublished("article-1", "published", "KPSS"),
    new ArticleUpdated("article-2", "updated", "YKS"),
  ])("queues an embedding job for %s", async (event) => {
    const queue = { enqueue: vi.fn(async () => undefined) };
    const listener = new ArticleEmbeddingListener(queue as never, { get: () => "true" } as never);

    if (event instanceof ArticlePublished) await listener.onPublished(event);
    else await listener.onUpdated(event);

    expect(queue.enqueue).toHaveBeenCalledWith(AI_EMBED_JOB, {
      articleId: event.articleId,
    });
  });
});
