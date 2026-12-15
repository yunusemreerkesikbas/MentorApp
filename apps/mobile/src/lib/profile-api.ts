import {
  ApiClientError,
  getUsersControllerMeUrl,
  getUsersControllerResendVerificationEmailUrl,
  getUsersControllerUpdateMeUrl,
  http,
} from "@mentor/api-client";
import type { AuthUser } from "@mentor/types";
import type { UpdateMeInput } from "@mentor/validation";
import { getApiBaseUrl } from "./env.js";
import { resolveContentMediaUrl } from "./knowledge-view.js";

export function fetchStudentProfile(signal?: AbortSignal) {
  return http<AuthUser>(getUsersControllerMeUrl(), { signal });
}

export function updateStudentProfile(payload: UpdateMeInput) {
  return http<AuthUser>(getUsersControllerUpdateMeUrl(), {
    method: "PATCH", body: JSON.stringify(payload),
  });
}

export function resendProfileVerification() {
  return http<{ ok: boolean }>(getUsersControllerResendVerificationEmailUrl(), { method: "POST" });
}

export function isProfileReauthentication(error: unknown) {
  return error instanceof ApiClientError && error.status === 403 &&
    error.body.code === "AUTH_REAUTHENTICATION_REQUIRED";
}

export function profileAvatarUrl(path: string) {
  return resolveContentMediaUrl(path, getApiBaseUrl());
}
