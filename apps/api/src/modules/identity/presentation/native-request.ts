import type { Request } from "express";
import { ForbiddenError } from "../../../common/errors/domain-error";

/** Native app calls only: no browser Origin or cookie may ride along (mobile token endpoints). */
export function requireNativeRequest(req: Request): void {
  if (req.headers["x-client-platform"] !== "mobile" || req.headers.origin !== undefined || req.headers.cookie !== undefined) {
    throw new ForbiddenError();
  }
}
