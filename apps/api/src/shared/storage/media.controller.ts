import { Throttle } from "@nestjs/throttler";
import {
  All,
  Controller,
  Get,
  Head,
  HttpException,
  Param,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { CurrentUser, type RequestUser } from "../../common/auth/current-user";
import { Public } from "../../common/auth/public.decorator";
import {
  NotFoundError,
  UnauthorizedError,
} from "../../common/errors/domain-error";
import { MediaReadService } from "./media-read.service";
import { MEDIA_SESSION_COOKIE } from "./media-session-proof";

@ApiExcludeController()
@Controller("storage/media")
export class MediaController {
  constructor(private readonly media: MediaReadService) {}

  @Head("mobile-private")
  async headMobilePrivate(@Query("grant") grant: unknown, @CurrentUser() actor: RequestUser, @Res() res: Response) {
    privacy(res);
    const metadata = await this.media.headAuthenticated(privateGrant(grant), actor);
    res.type(metadata.contentType).setHeader("Content-Length", metadata.size);
    res.end();
  }

  @Get("mobile-private")
  async readMobilePrivate(@Query("grant") grant: unknown, @CurrentUser() actor: RequestUser, @Res() res: Response) {
    privacy(res);
    const result = await this.media.readAuthenticated(privateGrant(grant), actor);
    res.type(result.contentType).send(result.bytes);
  }

  @Public()
  @Head("private")
  async headPrivate(@Query("grant") grant: unknown, @Req() req: Request, @Res() res: Response) {
    privacy(res);
    const metadata = await this.media.headPrivate(privateGrant(grant), req.cookies?.[MEDIA_SESSION_COOKIE]);
    res.type(metadata.contentType).setHeader("Content-Length", metadata.size);
    res.end();
  }
  @Public()
  @Head("public/*key")
  async headPublic(
    @Param("key") key: string[],
    @Req() req: Request,
    @Res() res: Response,
  ) {
    privacy(res);
    const metadata = await this.media.headPublic(publicKey(key, req));
    res.type(metadata.contentType).setHeader("Content-Length", metadata.size);
    res.end();
  }
  @Public()
  @Get("private")
  async readPrivate(@Query("grant") grant: unknown, @Req() req: Request, @Res() res: Response) {
    privacy(res);
    const result = await this.media.readPrivate(privateGrant(grant), req.cookies?.[MEDIA_SESSION_COOKIE]);
    res.type(result.contentType).send(result.bytes);
  }
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get("public/*key")
  async readPublic(
    @Param("key") key: string[],
    @Req() req: Request,
    @Res() res: Response,
  ) {
    privacy(res);
    const result = await this.media.readPublic(publicKey(key, req));
    res.type(result.contentType).send(result.bytes);
  }
  @Public()
  @All(["private", "public/*key"])
  unsupported(@Res() res: Response): never {
    privacy(res);
    throw new HttpException("Method Not Allowed", 405);
  }
}

function privacy(res: Response): void {
  res.set({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
}
function privateGrant(value: unknown): string {
  if (typeof value !== "string") throw new UnauthorizedError();
  return value;
}
function publicKey(value: string[], req: Request): string {
  if (
    !Array.isArray(value) ||
    /[%\\]/.test(req.originalUrl.split("?", 1)[0] ?? "")
  )
    throw new NotFoundError();
  return value.join("/");
}
