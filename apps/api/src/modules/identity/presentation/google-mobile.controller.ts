import { Body, Controller, Get, Header, HttpCode, Post, Query, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { I18nService } from "nestjs-i18n";
import type { AuthSession, GoogleMobileStartResponse } from "@mentor/types";
import { googleMobileBrowserSchema, googleMobileRedeemSchema, googleMobileStartSchema } from "@mentor/validation";
import { Public } from "../../../common/auth/public.decorator";
import { ForbiddenError } from "../../../common/errors/domain-error";
import { createZodDto } from "../../../common/validation/zod-dto";
import type { Env } from "../../../config/env.validation";
import { GoogleMobileAuthService } from "../application/google-mobile-auth.service";
import { GOOGLE_OAUTH_COOKIE_PATH, GOOGLE_OAUTH_STATE_COOKIE } from "../domain/identity.constants";

class GoogleMobileStartDto extends createZodDto(googleMobileStartSchema) {}
class GoogleMobileBrowserDto extends createZodDto(googleMobileBrowserSchema) {}
class GoogleMobileRedeemDto extends createZodDto(googleMobileRedeemSchema) {}

const APP_CALLBACK = "puhukoc://google-auth-callback";

@ApiTags("auth")
@Public()
@Controller("auth/google/mobile")
export class GoogleMobileController {
  constructor(
    private readonly mobile: GoogleMobileAuthService,
    private readonly config: ConfigService<Env, true>,
    private readonly i18n: I18nService,
  ) {}

  @Post("start")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  start(@Body() input: GoogleMobileStartDto, @Req() req: Request): Promise<GoogleMobileStartResponse> {
    this.requireNativeRequest(req);
    return this.mobile.start(input);
  }

  @Get("browser")
  async browser(@Query() query: GoogleMobileBrowserDto, @Res() res: Response): Promise<void> {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    const start = await this.mobile.open(query.id);
    res.cookie(GOOGLE_OAUTH_STATE_COOKIE, start.cookieValue, {
      path: GOOGLE_OAUTH_COOKIE_PATH,
      secure: this.config.get("NODE_ENV", { infer: true }) === "production",
      httpOnly: true,
      sameSite: "lax",
      expires: new Date(start.state.expiresAt),
    });
    res.redirect(start.url);
  }

  @Get("return")
  browserReturn(@Query("locale") locale: string | undefined, @Res() res: Response): void {
    const lang = locale === "en" ? "en" : "tr";
    const label = this.i18n.translate("identity.googleMobileReturn", { lang });
    res.set({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    });
    // Chrome requires a user gesture to reliably open the app from a browser tab.
    res.type("html").send(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PuhuKoç</title><main><a href="${APP_CALLBACK}">${label}</a></main></html>`);
  }

  @Post("redeem")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async redeem(
    @Body() input: GoogleMobileRedeemDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession | undefined> {
    this.requireNativeRequest(req);
    const result = await this.mobile.redeem(input.id, input.verifier);
    if (!result) {
      res.status(204);
      return undefined;
    }
    return {
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      refreshToken: result.tokens.refreshToken,
      user: result.user,
    };
  }

  private requireNativeRequest(req: Request): void {
    if (req.headers["x-client-platform"] !== "mobile" || req.headers.origin !== undefined || req.headers.cookie !== undefined) {
      throw new ForbiddenError();
    }
  }
}
