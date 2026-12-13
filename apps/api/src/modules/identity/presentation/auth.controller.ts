import { Body, Controller, Get, HttpCode, Post, Query, Req, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { I18nService } from "nestjs-i18n";
import type { Request, Response } from "express";
import type { AuthSession } from "@mentor/types";
import { studyRoomInviteReturnPathSchema } from "@mentor/validation";
import { Public } from "../../../common/auth/public.decorator";
import { DomainError } from "../../../common/errors/domain-error";
import { ErrorCode } from "../../../common/errors/error-code";
import type { Env } from "../../../config/env.validation";
import { MEDIA_SESSION_COOKIE, PRIVATE_MEDIA_PATH } from "../../../shared/storage/media-session-proof";
import {
  ADMIN_REFRESH_COOKIE,
  ADMIN_REFRESH_COOKIE_PATH,
  GOOGLE_OAUTH_COOKIE_PATH,
  GOOGLE_OAUTH_STATE_COOKIE,
  GOOGLE_OAUTH_STATE_TTL_MS,
  LEGACY_REFRESH_COOKIE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
} from "../domain/identity.constants";
import { AuthService, type AuthResult, type CoachSignupStatus } from "../application/auth.service";
import { WaitlistService } from "../application/waitlist.service";
import { GoogleAuthService, type GoogleOAuthState, type GoogleOAuthStatus } from "../application/google-auth.service";
import { GoogleMobileAuthService } from "../application/google-mobile-auth.service";
import {
  ForgotPasswordDto,
  GoogleOAuthCallbackQueryDto,
  GoogleOAuthStartQueryDto,
  JoinWaitlistDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  VerifyEmailDto,
} from "./auth.dto";

const MOBILE_PLATFORM_HEADER = "x-client-platform";
const MOBILE_REFRESH_HEADER = "x-refresh-token";

function isMobileClient(req?: Request): boolean {
  return req?.headers?.[MOBILE_PLATFORM_HEADER] === "mobile";
}

function resolveRefreshToken(req: Request | undefined, cookieName: string): string | undefined {
  const fromCookie = (req?.cookies as Record<string, string> | undefined)?.[cookieName];
  if (fromCookie) return fromCookie;
  if (cookieName === REFRESH_COOKIE && isMobileClient(req)) {
    const fromHeader = req?.headers?.[MOBILE_REFRESH_HEADER];
    if (typeof fromHeader === "string" && fromHeader.trim().length > 0) {
      return fromHeader.trim();
    }
  }
  return undefined;
}

/**
 * Auth endpoints — all @Public (they ARE the auth boundary).
 * Web refresh token travels ONLY in an httpOnly cookie scoped to /v1/auth;
 * mobile clients (`X-Client-Platform: mobile`) persist the rotated refresh token in SecureStore.
 * Throttled (brute-force brake; the real edge rate-limit is Cloudflare in prod).
 */
@ApiTags("auth")
@Public()
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly googleAuth: GoogleAuthService,
    private readonly config: ConfigService<Env, true>,
    private readonly i18n: I18nService,
    private readonly waitlist: WaitlistService,
    private readonly mobileGoogle: GoogleMobileAuthService,
  ) {}

  @Post("signup")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async signup(
    @Body() dto: SignupDto,
    @Res({ passthrough: true }) res: Response,
    @Req() req?: Request,
  ): Promise<AuthSession> {
    return this.finish(await this.auth.signup(dto, req), res, REFRESH_COOKIE, REFRESH_COOKIE_PATH, isMobileClient(req));
  }

  /** Public waitlist: the same 204 for new, duplicate, existing-user and open-mode requests. */
  @Post("waitlist")
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async joinWaitlist(@Body() dto: JoinWaitlistDto, @Req() req?: Request): Promise<void> {
    await this.waitlist.join(dto, req);
  }

  @Post("login")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Req() req?: Request,
  ): Promise<AuthSession> {
    return this.finish(await this.auth.login(dto, req), res, REFRESH_COOKIE, REFRESH_COOKIE_PATH, isMobileClient(req));
  }

  @Post("admin/login")
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async adminLogin(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
    @Req() req: Request & { cloudflareAccessEmail?: string },
  ): Promise<AuthSession> {
    return this.finish(await this.auth.loginAdmin(dto, req.cloudflareAccessEmail), res, ADMIN_REFRESH_COOKIE, ADMIN_REFRESH_COOKIE_PATH);
  }

  @Get("google/start")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async googleStart(
    @Query() query: GoogleOAuthStartQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const start = await this.googleAuth.createStartFor({
      mode: query.mode,
      locale: query.locale,
      returnTo: query.returnTo,
      kvkkAccepted: query.kvkkAccepted === "true",
      termsAccepted: query.termsAccepted === "true",
      ageEligibilityConfirmed: query.ageEligibilityConfirmed === "true",
    });
    const isProd = this.config.get("NODE_ENV", { infer: true }) === "production";
    res.cookie(GOOGLE_OAUTH_STATE_COOKIE, start.cookieValue, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: GOOGLE_OAUTH_COOKIE_PATH,
      maxAge: GOOGLE_OAUTH_STATE_TTL_MS,
    });
    res.redirect(start.url);
  }

  @Get("google/status")
  googleStatus(): Promise<GoogleOAuthStatus> {
    return this.googleAuth.status();
  }

  /** Whether coach signup is open (`mentorship.applications.open`), asked before the form is shown. */
  @Get("coach-signup/status")
  coachSignupStatus(): Promise<CoachSignupStatus> {
    return this.auth.coachSignupStatus();
  }

  @Get("google/callback")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async googleCallback(
    @Query() query: GoogleOAuthCallbackQueryDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const raw = (req.cookies as Record<string, string> | undefined)?.[GOOGLE_OAUTH_STATE_COOKIE];
    res.clearCookie(GOOGLE_OAUTH_STATE_COOKIE, { path: GOOGLE_OAUTH_COOKIE_PATH });
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    let state: GoogleOAuthState | undefined;
    try {
      state = this.googleAuth.verifyState(raw, query.state);
      if (state.mode !== "link" && state.mobileAttemptId) {
        await this.mobileGoogle.callback(state, query.code, query.error);
        res.redirect(303, `/v1/auth/google/mobile/return?locale=${state.locale}`);
        return;
      }
      if (!query.code || query.error) {
        throw new DomainError(ErrorCode.AUTH_GOOGLE_STATE_INVALID, 400);
      }
      if (state.mode === "link") {
        await this.googleAuth.linkCallback(query.code, state);
        const appUrl = this.config.get("APP_URL", { infer: true }).replace(/\/$/, "");
        res.redirect(`${appUrl}${state.returnTo}?googleLinked=true`);
        return;
      }
      const result = await this.googleAuth.callback(query.code, state);
      this.finish(result, res);
      res.redirect(this.googleAuth.redirectUrl(state, result.user));
    } catch (err) {
      if (!(err instanceof DomainError)) throw err;
      const locale = state?.locale ?? "tr";
      // A refused Google SIGNUP lands back on the signup page (invite flag kept), not on login.
      const signup = state?.mode === "signup";
      const path =
        state?.mode === "link"
          ? state.returnTo
          : signup
            ? locale === "tr" ? "/kayit" : "/en/signup"
            : locale === "tr" ? "/giris" : "/en/login";
      const appUrl = this.config.get("APP_URL", { infer: true }).replace(/\/$/, "");
      const params = new URLSearchParams(signup ? { davet: "1" } : {});
      if (state && state.mode !== "link" && studyRoomInviteReturnPathSchema.safeParse(state.returnTo).success) {
        params.set("next", state.returnTo);
      }
      params.set("googleError", this.i18n.translate(`errors.${err.code}`, { lang: locale }));
      params.set("googleErrorCode", err.code);
      res.redirect(`${appUrl}${path}?${params.toString()}`);
    }
  }

  @Post("refresh")
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const raw = resolveRefreshToken(req, REFRESH_COOKIE);
    // Missing cookie/header → same 401 path as an invalid token (service throws).
    return this.finish(
      await this.auth.refresh(raw ?? ""),
      res,
      REFRESH_COOKIE,
      REFRESH_COOKIE_PATH,
      isMobileClient(req),
    );
  }

  @Post("admin/refresh")
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async adminRefresh(
    @Req() req: Request & { cloudflareAccessEmail?: string },
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const raw = (req.cookies as Record<string, string> | undefined)?.[ADMIN_REFRESH_COOKIE];
    return this.finish(await this.auth.refreshAdmin(raw ?? "", req.cloudflareAccessEmail), res, ADMIN_REFRESH_COOKIE, ADMIN_REFRESH_COOKIE_PATH);
  }

  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const raw = resolveRefreshToken(req, REFRESH_COOKIE);
    await this.auth.logout(raw);
    res.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
    res.clearCookie(MEDIA_SESSION_COOKIE, { path: PRIVATE_MEDIA_PATH });
  }

  @Post("admin/logout")
  @HttpCode(204)
  async adminLogout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const raw = (req.cookies as Record<string, string> | undefined)?.[ADMIN_REFRESH_COOKIE];
    await this.auth.logout(raw);
    res.clearCookie(ADMIN_REFRESH_COOKIE, { path: ADMIN_REFRESH_COOKIE_PATH });
  }

  @Post("verify-email")
  @HttpCode(200)
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<{ ok: true }> {
    await this.auth.verifyEmail(dto);
    return { ok: true };
  }

  @Post("forgot-password")
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req?: Request): Promise<{ ok: true }> {
    await this.auth.forgotPassword(dto, req);
    return { ok: true }; // always 200 — no user enumeration
  }

  @Post("reset-password")
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ ok: true }> {
    await this.auth.resetPassword(dto);
    return { ok: true };
  }

  /** Sets the refresh cookie and shapes the public AuthSession payload. */
  private finish(
    result: AuthResult,
    res: Response,
    cookieName = REFRESH_COOKIE,
    cookiePath = REFRESH_COOKIE_PATH,
    includeRefreshToken = false,
  ): AuthSession {
    const isProd = this.config.get("NODE_ENV", { infer: true }) === "production";
    res.cookie(cookieName, result.tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: cookiePath,
      expires: result.tokens.refreshExpiresAt,
    });
    res.clearCookie(LEGACY_REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
    if (cookieName === REFRESH_COOKIE && result.tokens.mediaSessionProof) {
      res.cookie(MEDIA_SESSION_COOKIE, result.tokens.mediaSessionProof, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: PRIVATE_MEDIA_PATH,
        expires: result.tokens.refreshExpiresAt,
      });
    }
    return {
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      user: result.user,
      ...(includeRefreshToken ? { refreshToken: result.tokens.refreshToken } : {}),
    };
  }
}
