import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import type { Request } from "express";
import type { Env } from "../../../config/env.validation";
import type { MobileAttestationVerifier } from "../application/mobile-client-shield.service";

@Injectable()
export class FirebaseAppCheckVerifier implements MobileAttestationVerifier {
  private readonly logger = new Logger(FirebaseAppCheckVerifier.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async verify(req: Request): Promise<boolean> {
    const token = req.headers["x-firebase-appcheck"];
    if (typeof token !== "string" || !token || token.length > 8192) return false;
    const projectId = this.config.get("FIREBASE_APP_CHECK_PROJECT_ID", { infer: true });
    const ios = this.config.get("FIREBASE_APP_CHECK_IOS_APP_ID", { infer: true });
    const android = this.config.get("FIREBASE_APP_CHECK_ANDROID_APP_ID", { infer: true });
    if (!projectId || !ios || !android) return false;
    try {
      const name = `mentor-app-check-${projectId}`;
      const app = getApps().find(candidate => candidate.name === name)
        ?? initializeApp({ projectId, credential: applicationDefault() }, name);
      const result = await getAppCheck(app).verifyToken(token, { consume: true });
      if (result.appId !== ios && result.appId !== android) return this.refuse("wrong_app");
      return result.alreadyConsumed === false || this.refuse("replayed");
    } catch (error) {
      // Firebase's own code, e.g. `app-check/permission-denied`; without one the SDK never reached Firebase.
      const code = (error as { code?: unknown } | null)?.code;
      return this.refuse(typeof code === "string" ? code.replace(/^.*\//, "").replaceAll("-", "_").toLowerCase() : "unavailable");
    }
  }

  /** One reason in the log (as the event name, see `log-record.ts`); the phone only learns that it was refused. */
  private refuse(reason: string): false {
    this.logger.warn({ event: `app_check.refused.${reason}` });
    return false;
  }
}
