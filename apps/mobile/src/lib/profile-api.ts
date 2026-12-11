import {
  ApiClientError,
  getUsersControllerCreateAvatarUploadUrlUrl,
  getUsersControllerMeUrl,
  getUsersControllerResendVerificationEmailUrl,
  getUsersControllerUpdateMeUrl,
  http,
} from "@mentor/api-client";
import type { AuthUser, AvatarUploadUrlDto } from "@mentor/types";
import type { UpdateMeInput } from "@mentor/validation";
import { getApiBaseUrl } from "./env.js";
import { resolveContentMediaUrl } from "./knowledge-view.js";

export type AvatarMime = "image/jpeg" | "image/png";
export const PROFILE_AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export class AvatarUploadError extends Error {
  constructor(readonly code: "largePhoto" | "invalidPhoto" | "photoError") {
    super(code);
  }
}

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

export async function uploadProfileAvatar(uri: string, mimeType: AvatarMime) {
  const photo = await fetch(uri).then((response) => response.blob()).catch(() => {
    throw new AvatarUploadError("photoError");
  });
  if (photo.size > PROFILE_AVATAR_MAX_BYTES) throw new AvatarUploadError("largePhoto");
  const ticket = await http<AvatarUploadUrlDto>(getUsersControllerCreateAvatarUploadUrlUrl(), {
    method: "POST", body: JSON.stringify({ contentType: mimeType }),
  });
  if (photo.size > ticket.maxBytes) throw new AvatarUploadError("largePhoto");
  const uploaded = await fetch(profileAvatarUrl(ticket.uploadUrl), {
    method: "PUT", headers: { "Content-Type": mimeType }, body: photo,
  }).catch(() => { throw new AvatarUploadError("photoError"); });
  if (!uploaded.ok) throw new AvatarUploadError("photoError");
  return ticket.key;
}
