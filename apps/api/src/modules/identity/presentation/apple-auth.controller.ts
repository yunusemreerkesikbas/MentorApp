import { Body, Controller, Get, Header, HttpCode, Post, Req } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import type { AuthSession } from "@mentor/types";
import { appleMobileSignInSchema } from "@mentor/validation";
import { Public } from "../../../common/auth/public.decorator";
import { createZodDto } from "../../../common/validation/zod-dto";
import { AppleAuthService } from "../application/apple-auth.service";
import { requireNativeRequest } from "./native-request";

class AppleMobileSignInDto extends createZodDto(appleMobileSignInSchema) {}

@ApiTags("auth")
@Public()
@Controller("auth/apple")
export class AppleAuthController {
  constructor(private readonly apple: AppleAuthService) {}

  @Get("status")
  @Header("Cache-Control", "no-store")
  status(): { enabled: boolean } {
    return this.apple.status();
  }

  @Post("mobile")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async signIn(@Body() input: AppleMobileSignInDto, @Req() req: Request): Promise<AuthSession> {
    requireNativeRequest(req);
    const result = await this.apple.signIn(input);
    return {
      accessToken: result.tokens.accessToken,
      expiresIn: result.tokens.expiresIn,
      refreshToken: result.tokens.refreshToken,
      user: result.user,
    };
  }
}
