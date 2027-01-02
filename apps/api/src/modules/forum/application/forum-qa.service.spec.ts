import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpStatus } from "@nestjs/common";
import { UserRole, ZoneMemberStatus, ZoneRole, ZoneType } from "@mentor/types";
import { ErrorCode } from "../../../common/errors/error-code";
import { ForumQaService } from "./forum-qa.service";

const question = (over: Record<string, unknown> = {}) => ({
  id: "q1",
  zoneId: "z1",
  authorId: "asker",
  title: "Soru?",
  body: "gövde",
  status: "OPEN",
  acceptedPostId: null,
  isPinned: false,
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date("2026-06-22T10:00:00Z"),
  updatedAt: new Date("2026-06-22T10:00:00Z"),
  ...over,
});

const answer = (over: Record<string, unknown> = {}) => ({
  id: "a1",
  threadId: "q1",
  authorId: "answerer",
  body: "cevap",
  isAccepted: false,
  deletedAt: null,
  deletedBy: null,
  createdAt: new Date("2026-06-22T11:00:00Z"),
  updatedAt: new Date("2026-06-22T11:00:00Z"),
  ...over,
});

const makeThreadRepo = () => ({
  findById: vi.fn().mockResolvedValue(question()),
  setQaAccepted: vi.fn().mockResolvedValue(true),
  searchQuestions: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  reactionCountsByThread: vi.fn().mockResolvedValue(new Map()),
  myReactionsByThread: vi.fn().mockResolvedValue(new Map()),
});
const makePostRepo = () => ({
  createAnswer: vi.fn().mockResolvedValue(answer()),
  listByThread: vi.fn().mockResolvedValue([]),
  findById: vi.fn().mockResolvedValue(answer()),
  setAccepted: vi.fn().mockResolvedValue(undefined),
  softDelete: vi.fn().mockResolvedValue(undefined),
});
const makeZoneRepo = (memberStatus: string | null = ZoneMemberStatus.ACTIVE) => ({
  findById: vi.fn().mockResolvedValue({ id: "z1", type: ZoneType.QA }),
  findMembership: vi
    .fn()
    .mockResolvedValue(memberStatus ? { role: ZoneRole.MEMBER, status: memberStatus } : null),
});
const makeAttachmentRepo = () => ({
  insertMany: vi.fn().mockResolvedValue([]),
  listForTargets: vi.fn().mockResolvedValue(new Map()),
});
const bookmarks = { myBookmarkedTargets: vi.fn().mockResolvedValue(new Set()) };
const mentions = { dispatch: vi.fn().mockResolvedValue(undefined) };
const config = { get: vi.fn().mockResolvedValue(true) };
const events = { emit: vi.fn(), emitAsync: vi.fn().mockResolvedValue([]) };
const storage = {
  getPublicUrl: vi.fn((key: string) => `/v1/storage/fake-object?key=${encodeURIComponent(key)}`),
  readObject: vi.fn().mockResolvedValue(Buffer.from("img")),
};
const actor = (id: string, roles: string[] = [UserRole.STUDENT]) => ({ id, roles });

describe("ForumQaService", () => {
  let threads: ReturnType<typeof makeThreadRepo>;
  let posts: ReturnType<typeof makePostRepo>;
  let attachments: ReturnType<typeof makeAttachmentRepo>;

  beforeEach(() => {
    threads = makeThreadRepo();
    posts = makePostRepo();
    attachments = makeAttachmentRepo();
    events.emit.mockClear();
    events.emitAsync.mockClear();
    storage.readObject.mockClear();
  });

  const svc = (zoneRepo: ReturnType<typeof makeZoneRepo>, discovery?: object) =>
    new ForumQaService(
      threads as never,
      posts as never,
      zoneRepo as never,
      attachments as never,
      bookmarks as never,
      config as never,
      events as never,
      storage as never,
      mentions as never,
      discovery as never,
    );

  it("exposes server edit eligibility for the question and its answer authors", async () => {
    const createdAt = new Date();
    threads.findById.mockResolvedValue(question({ authorId: "viewer", createdAt }));
    posts.listByThread.mockResolvedValue([
      answer({ id: "open", authorId: "viewer", createdAt }),
      answer({ id: "accepted", authorId: "viewer", createdAt, isAccepted: true }),
      answer({ id: "other", authorId: "other", createdAt }),
    ]);
    const discovery = {
      tagsByThread: vi.fn().mockResolvedValue(new Map()),
      helpfulCounts: vi.fn().mockResolvedValue(new Map()),
      myHelpfulTargets: vi.fn().mockResolvedValue(new Set()),
      interactionCount: vi.fn().mockResolvedValue(3),
      postInteractionCounts: vi.fn().mockResolvedValue(new Map([["open", 0], ["accepted", 1], ["other", 0]])),
    };
    const zones = makeZoneRepo();
    zones.findMembership.mockResolvedValue({ role: ZoneRole.MODERATOR, status: ZoneMemberStatus.ACTIVE });
    const detail = await svc(zones, discovery).getQuestion("viewer", "q1");
    expect(detail.question.capabilities).toMatchObject({ canEdit: false, canModerate: true });
    expect(detail.answers.map((item) => item.capabilities?.canEdit)).toEqual([true, false, false]);
    expect(discovery.postInteractionCounts).toHaveBeenCalledOnce();
  });

  it("rejects a non-member answering", async () => {
    await expect(
      svc(makeZoneRepo(null)).answer(actor("u1"), "q1", { body: "cevap" }),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.FORBIDDEN });
    expect(posts.createAnswer).not.toHaveBeenCalled();
  });

  it("turns back an answer with a swear word", async () => {
    await expect(
      svc(makeZoneRepo()).answer(actor("u1"), "q1", { body: "siktir git" }),
    ).rejects.toMatchObject({ code: ErrorCode.FORUM_LANGUAGE_NOT_ALLOWED });
    expect(posts.createAnswer).not.toHaveBeenCalled();
  });

  it("an ACTIVE member can answer + notifies the asker", async () => {
    const view = await svc(makeZoneRepo()).answer(actor("u1"), "q1", { body: "cevap" });
    expect(view.id).toBe("a1");
    expect(posts.createAnswer).toHaveBeenCalledWith({ threadId: "q1", authorId: "u1", body: "cevap" });
    expect(events.emit).toHaveBeenCalledWith("forum.question.answered", {
      threadId: "q1",
      recipientId: "asker",
      actorId: "u1",
    });
  });

  it("persists a valid image attachment on an answer (Phase 2)", async () => {
    const key = "forum-attachments/u1/abcdef01.jpg";
    await svc(makeZoneRepo()).answer(actor("u1"), "q1", {
      body: "cevap",
      attachments: [{ key, mimeType: "image/jpeg" }],
    });
    expect(attachments.insertMany).toHaveBeenCalledWith("POST", "a1", "u1", [
      expect.objectContaining({ kind: "image", storageKey: key, mimeType: "image/jpeg" }),
    ]);
  });

  it("rejects an attachment key outside the uploader's prefix (no answer left behind)", async () => {
    await expect(
      svc(makeZoneRepo()).answer(actor("u1"), "q1", {
        body: "cevap",
        attachments: [{ key: "forum-attachments/OTHER/abcdef01.jpg", mimeType: "image/jpeg" }],
      }),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.BAD_REQUEST });
    expect(posts.createAnswer).not.toHaveBeenCalled();
  });

  it("rejects a spoofed non-allowed mime even under a valid key", async () => {
    // The typed AttachmentInput already bounds mimeType to the image+file allowlist; the cast simulates
    // a raw client bypassing our types with a disallowed mime, which the service must reject at runtime.
    const spoofed = [{ key: "forum-attachments/u1/abcdef01.jpg", mimeType: "application/zip" }];
    await expect(
      svc(makeZoneRepo()).answer(actor("u1"), "q1", { body: "cevap", attachments: spoofed as never }),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.BAD_REQUEST });
    expect(posts.createAnswer).not.toHaveBeenCalled();
  });

  it("only the asker can accept; others are forbidden", async () => {
    await expect(
      svc(makeZoneRepo()).accept(actor("notAsker"), "q1", "a1"),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.FORBIDDEN });
  });

  it("asker accepts → marks post + thread and emits ANSWER_ACCEPTED", async () => {
    await svc(makeZoneRepo()).accept(actor("asker"), "q1", "a1");
    expect(posts.setAccepted).toHaveBeenCalledWith("a1", true);
    expect(threads.setQaAccepted).toHaveBeenCalledWith("q1", "a1");
    expect(events.emitAsync).toHaveBeenCalledWith(
      "forum.answer.accepted",
      expect.objectContaining({ threadId: "q1", postId: "a1", answerAuthorId: "answerer", askerId: "asker" }),
    );
  });

  it("a second accept is rejected (one-shot, 409) — atomic claim returns false", async () => {
    threads.setQaAccepted.mockResolvedValue(false); // already claimed by a prior accept
    await expect(
      svc(makeZoneRepo()).accept(actor("asker"), "q1", "a1"),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.CONFLICT });
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it("rejects accepting an answer that belongs to another question", async () => {
    posts.findById.mockResolvedValue(answer({ threadId: "OTHER" }));
    await expect(
      svc(makeZoneRepo()).accept(actor("asker"), "q1", "a1"),
    ).rejects.toMatchObject({ httpStatus: HttpStatus.NOT_FOUND });
  });
});
