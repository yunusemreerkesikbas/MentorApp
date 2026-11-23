import type { AuthUser } from "@mentor/types";
import type { UpdateMeInput } from "@mentor/validation";

export type ProfileFields = Record<"displayName" | "username" | "email" | "bio" | "website", string>;
type ProfileRecord = Pick<AuthUser, keyof ProfileFields | "avatarUrl">;

export function profileFields(user: ProfileRecord): ProfileFields {
  return {
    displayName: user.displayName,
    username: user.username ?? "",
    email: user.email,
    bio: user.bio ?? "",
    website: user.website ?? "",
  };
}

export function profilePatch(user: ProfileRecord, fields: ProfileFields, removeAvatar: boolean) {
  const patch: UpdateMeInput = {};
  const stored = profileFields(user);

  for (const field of ["displayName", "username", "bio", "website"] as const) {
    const value = fields[field].trim();
    if (value !== stored[field]) patch[field] = value;
  }
  const email = fields.email.trim().toLowerCase();
  if (email !== stored.email.toLowerCase()) patch.email = email;
  if (removeAvatar && user.avatarUrl) patch.avatarStorageKey = null;
  return patch;
}
