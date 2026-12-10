import { HttpStatus, Injectable, type MessageEvent, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { from, interval, Observable, Subject } from "rxjs";
import { exhaustMap, share } from "rxjs/operators";
import { ConfigRegistryService } from "../../../common/config/config-registry.service";
import { ErrorCode } from "../../../common/errors/error-code";
import { DomainError, UnauthorizedError } from "../../../common/errors/domain-error";
import { TokenService } from "../../identity/application/token.service";

const STREAM_TOKEN_TTL_MS = 60_000;
const HEARTBEAT_INTERVAL_MS = 25_000;
export const REALTIME_QUEUE_TTL_MS = 5 * 60_000;
export interface StreamPrincipal { userId: string; sessionId: string }

/** Process-local, one-time SSE tickets always retain their originating login session. */
@Injectable()
export class NotificationStreamService implements OnModuleInit, OnModuleDestroy {
  private readonly tokens = new Map<string, StreamPrincipal & { exp: number }>();
  private readonly streams = new Map<string, Set<Subject<MessageEvent>>>();
  private readonly pending = new Map<string, { data: Record<string, unknown>; exp: number }>();
  private readonly perUser = new Map<string, number>();
  private readonly perSession = new Map<string, number>();
  private readonly heartbeats = new Map<string, Observable<unknown>>();
  private connections = 0;
  private cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly sessions: TokenService, private readonly config: ConfigRegistryService) {}

  onModuleInit(): void {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [token, entry] of this.tokens) if (entry.exp <= now) this.tokens.delete(token);
      for (const [userId, entry] of this.pending) if (entry.exp <= now) this.pending.delete(userId);
    }, STREAM_TOKEN_TTL_MS);
  }

  onModuleDestroy(): void {
    clearInterval(this.cleanupTimer);
    for (const set of this.streams.values()) for (const subject of set) subject.complete();
    this.streams.clear();
    this.tokens.clear();
    this.pending.clear();
  }

  createStreamToken(userId: string, sessionId: string): string {
    const token = randomUUID();
    this.tokens.set(token, { userId, sessionId, exp: Date.now() + STREAM_TOKEN_TTL_MS });
    return token;
  }

  validateAndConsumeStreamToken(token: string): StreamPrincipal {
    const entry = this.tokens.get(token);
    this.tokens.delete(token);
    if (!entry || entry.exp <= Date.now()) throw new UnauthorizedError();
    return { userId: entry.userId, sessionId: entry.sessionId };
  }

  async createStream(userId: string, sessionId: string): Promise<Observable<MessageEvent>> {
    const [sessionLimit, userLimit, instanceLimit] = await Promise.all([
      this.config.get("notifications.stream.max_per_session"),
      this.config.get("notifications.stream.max_per_user"),
      this.config.get("notifications.stream.max_per_instance"),
    ]);
    const sessionCount = this.perSession.get(sessionId) ?? 0;
    const userCount = this.perUser.get(userId) ?? 0;
    if (sessionCount >= sessionLimit || userCount >= userLimit || this.connections >= instanceLimit) {
      throw new DomainError(ErrorCode.TOO_MANY_REQUESTS, HttpStatus.TOO_MANY_REQUESTS);
    }
    // Reserve before awaiting I/O so concurrent opens count toward every limit.
    this.connections++;
    this.perSession.set(sessionId, sessionCount + 1);
    this.perUser.set(userId, userCount + 1);
    const release = () => {
      this.connections--;
      this.decrement(this.perUser, userId);
      this.decrement(this.perSession, sessionId);
      if (!this.perSession.has(sessionId)) this.heartbeats.delete(sessionId);
    };
    try {
      await this.sessions.validateSession(sessionId, userId);
    } catch (error) {
      release();
      throw error;
    }
    // A client can disconnect before Nest subscribes to its authenticated stream.
    let available = true;
    const expiry = setTimeout(() => { available = false; release(); }, STREAM_TOKEN_TTL_MS);
    expiry.unref();
    return new Observable<MessageEvent>((subscriber) => {
      if (!available) { subscriber.complete(); return; }
      available = false;
      clearTimeout(expiry);
      const subject = new Subject<MessageEvent>();
      let set = this.streams.get(userId);
      if (!set) { set = new Set(); this.streams.set(userId, set); }
      set.add(subject);
      const live = subject.subscribe(subscriber);
      let checks = this.heartbeats.get(sessionId);
      if (!checks) {
        checks = interval(HEARTBEAT_INTERVAL_MS).pipe(
          exhaustMap(() => from(this.sessions.validateSession(sessionId, userId))),
          share(),
        );
        this.heartbeats.set(sessionId, checks);
      }
      const heartbeat = checks.subscribe({
        next: () => subscriber.next({ data: "" }),
        // Revocation, account deletion, expiry or a failed auth lookup closes the stream.
        error: () => subscriber.complete(),
      });
      const queued = this.pending.get(userId);
      this.pending.delete(userId);
      if (queued && queued.exp > Date.now()) subscriber.next({ data: queued.data });
      return () => {
        heartbeat.unsubscribe();
        live.unsubscribe();
        release();
        set.delete(subject);
        if (set.size === 0) this.streams.delete(userId);
      };
    });
  }

  private decrement(counts: Map<string, number>, id: string): void {
    const remaining = counts.get(id)! - 1;
    if (remaining > 0) counts.set(id, remaining);
    else counts.delete(id);
  }

  pushRealtimeEvent(userId: string, event: string, extra?: Record<string, unknown>, queueTtlMs?: number): void {
    const data = { event, ...extra };
    const set = this.streams.get(userId);
    if (set?.size) {
      for (const subject of set) subject.next({ data });
    } else if (queueTtlMs) {
      this.pending.set(userId, { data, exp: Date.now() + queueTtlMs });
    }
  }
}
