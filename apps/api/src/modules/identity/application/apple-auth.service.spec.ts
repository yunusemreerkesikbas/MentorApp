import { createHash } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createLocalJWKSet, exportJWK, exportPKCS8, generateKeyPair, SignJWT, type JWTPayload, type KeyLike } from "jose";
import { appleMobileSignInSchema } from "@mentor/validation";
import { FeatureFlag } from "../../../common/config/config.catalog";
import { ErrorCode } from "../../../common/errors/error-code";
import { AuthProvider } from "../domain/identity.constants";
import { APPLE_ISSUER, AppleAuthService, verifyAppleIdentityToken } from "./apple-auth.service";

const BUNDLE = "com.puhukoc.app";
const NONCE = "raw-nonce-raw-nonce-raw-nonce-raw-nonce-1234";
const NONCE_HASH = createHash("sha256").update(NONCE).digest("hex");

let signingKey: KeyLike;
let keys: ReturnType<typeof createLocalJWKSet>;
let applePem: string;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  signingKey = pair.privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" }] });
  const ec = await generateKeyPair("ES256", { extractable: true });
  applePem = await exportPKCS8(ec.privateKey);
});

afterEach(() => vi.unstubAllGlobals());

function token(claims: JWTPayload = {}, options: { iss?: string; aud?: string; exp?: number } = {}): Promise<string> {
  return new SignJWT({ email: "student@example.com", email_verified: "true", nonce: NONCE_HASH, ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(options.iss ?? APPLE_ISSUER)
    .setAudience(options.aud ?? BUNDLE)
    .setSubject("apple-sub")
    .setIssuedAt()
    .setExpirationTime(options.exp ?? "10m")
    .sign(signingKey);
}

const verify = async (value: Promise<string>, nonce = NONCE) =>
  verifyAppleIdentityToken(await value, { keys, clientIds: [BUNDLE, `${BUNDLE}.development`], nonce });

describe("verifyAppleIdentityToken", () => {
  it("accepts a signed token for our bundle with the hashed nonce", async () => {
    await expect(verify(token())).resolves.toEqual({
      sub: "apple-sub", email: "student@example.com", emailVerified: true, privateRelay: false, clientId: BUNDLE,
    });
  });

  it("marks a Hide My Email relay address", async () => {
    const identity = await verify(token({ email: "Abc123@privaterelay.appleid.com", is_private_email: true }));
    expect(identity).toMatchObject({ email: "abc123@privaterelay.appleid.com", privateRelay: true });
  });

  it.each([
    ["another app's audience", () => token({}, { aud: "com.other.app" })],
    ["a foreign issuer", () => token({}, { iss: "https://evil.example.com" })],
    ["an expired token", () => token({}, { exp: Math.floor(Date.now() / 1000) - 60 })],
    ["the raw nonce instead of its hash", () => token({ nonce: NONCE })],
    ["a malformed email", () => token({ email: "not-an-email" })],
  ])("rejects %s", async (_label, make) => {
    await expect(verify(make())).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_TOKEN_INVALID });
  });

  it("rejects a nonce that does not match the token", async () => {
    await expect(verify(token(), `${NONCE}x`)).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_TOKEN_INVALID });
  });

  it("rejects a token signed by another key", async () => {
    const other = await generateKeyPair("RS256");
    const forged = new SignJWT({ email: "student@example.com", nonce: NONCE_HASH })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(APPLE_ISSUER).setAudience(BUNDLE).setSubject("apple-sub").setExpirationTime("10m")
      .sign(other.privateKey);
    await expect(verify(forged)).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_TOKEN_INVALID });
  });
});

function setup(env: Record<string, string | undefined> = {}, flags: { pilot?: boolean } = {}) {
  const config = { APPLE_SIGN_IN_CLIENT_IDS: `${BUNDLE}, ${BUNDLE}.development`, ...env };
  const user = {
    id: "user-1", email: "student@example.com", displayName: "Student", roles: ["STUDENT"], organizationId: null,
    status: "ACTIVE", emailVerifiedAt: new Date(), createdAt: new Date(),
  };
  const account = { id: "acc-1", userId: "user-1", refreshToken: null as string | null };
  const usersRepo = {
    findByIdService: vi.fn(async () => user),
    findByEmailService: vi.fn(async (): Promise<typeof user | undefined> => undefined),
    createService: vi.fn(async () => user),
  };
  const authAccounts = {
    findByProviderSubject: vi.fn(async (): Promise<typeof account | undefined> => undefined),
    create: vi.fn(async () => account),
    saveRefreshToken: vi.fn(async () => undefined),
  };
  const invitations = {
    findInvited: vi.fn(async (): Promise<{ role: string } | undefined> => undefined),
    deleteByEmail: vi.fn(async () => undefined),
  };
  const registry = {
    get: vi.fn(async (flag: string) =>
      flag === FeatureFlag.SIGNUP_ENABLED ? true : flag === FeatureFlag.SIGNUP_PILOT_ENABLED ? flags.pilot ?? true : undefined),
  };
  const tokens = { issue: vi.fn(async () => ({ accessToken: "a", refreshToken: "r", expiresIn: 900 })) };
  const service = new AppleAuthService(
    { get: (key: keyof typeof config) => config[key] } as never,
    registry as never,
    usersRepo as never,
    authAccounts as never,
    tokens as never,
    { getPublicUrl: () => "" } as never,
    invitations as never,
  );
  service.keys = keys;
  return { service, user, account, usersRepo, authAccounts, invitations, tokens };
}

async function input(mode: "login" | "signup", extra: Record<string, unknown> = {}) {
  const consents = mode === "signup" ? { kvkkAccepted: true, termsAccepted: true, ageEligibilityConfirmed: true } : {};
  return appleMobileSignInSchema.parse({
    mode, locale: "tr", identityToken: await token(extra), nonce: NONCE, authorizationCode: "apple-code", ...consents,
  });
}

describe("AppleAuthService.signIn", () => {
  it("is unavailable until bundle ids are configured", async () => {
    const { service } = setup({ APPLE_SIGN_IN_CLIENT_IDS: "" });
    expect(service.status()).toEqual({ enabled: false });
    await expect(service.signIn(await input("login"))).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_UNAVAILABLE });
  });

  it("signs in a user already linked to this Apple ID", async () => {
    const { service, account, authAccounts, tokens, usersRepo } = setup();
    authAccounts.findByProviderSubject.mockResolvedValue(account);

    await expect(service.signIn(await input("login"))).resolves.toMatchObject({ user: { id: "user-1" } });
    expect(authAccounts.findByProviderSubject).toHaveBeenCalledWith(AuthProvider.APPLE, "apple-sub");
    expect(usersRepo.createService).not.toHaveBeenCalled();
    expect(tokens.issue).toHaveBeenCalledWith(expect.objectContaining({ id: "user-1" }));
  });

  it("links Apple to an existing account with the same verified email", async () => {
    const { service, user, usersRepo, authAccounts } = setup();
    usersRepo.findByEmailService.mockResolvedValue(user);

    await expect(service.signIn(await input("login"))).resolves.toMatchObject({ user: { id: "user-1" } });
    expect(authAccounts.create).toHaveBeenCalledWith({
      userId: "user-1", provider: AuthProvider.APPLE, providerSubject: "apple-sub", providerEmail: "student@example.com",
    });
    expect(usersRepo.createService).not.toHaveBeenCalled();
  });

  it("does not link to an account whose email was never verified", async () => {
    const { service, user, usersRepo, authAccounts } = setup();
    usersRepo.findByEmailService.mockResolvedValue({ ...user, emailVerifiedAt: null as never });

    await expect(service.signIn(await input("login"))).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_LINK_REQUIRED });
    expect(authAccounts.create).not.toHaveBeenCalled();
  });

  it("signs a linked Apple ID in even when the token carries no email", async () => {
    const { service, account, authAccounts } = setup();
    authAccounts.findByProviderSubject.mockResolvedValue(account);
    await expect(service.signIn(await input("login", { email: undefined }))).resolves.toMatchObject({ user: { id: "user-1" } });
  });

  it("cannot link or create without an email in the token", async () => {
    const { service, usersRepo } = setup();
    await expect(service.signIn(await input("signup", { email: undefined }))).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_TOKEN_INVALID });
    expect(usersRepo.findByEmailService).not.toHaveBeenCalled();
  });

  it("refuses a suspended linked account", async () => {
    const { service, user, account, usersRepo, authAccounts } = setup();
    authAccounts.findByProviderSubject.mockResolvedValue(account);
    usersRepo.findByIdService.mockResolvedValue({ ...user, status: "SUSPENDED" });
    await expect(service.signIn(await input("login"))).rejects.toMatchObject({ code: ErrorCode.AUTH_ACCOUNT_SUSPENDED });
  });

  it("sends an unknown Apple ID on the login screen to the waitlist code", async () => {
    const { service, usersRepo } = setup();
    await expect(service.signIn(await input("login"))).rejects.toMatchObject({ code: ErrorCode.AUTH_APPLE_ACCOUNT_NOT_FOUND });
    expect(usersRepo.createService).not.toHaveBeenCalled();
  });

  it("does not create an uninvited account while signup is invite-only", async () => {
    const { service, usersRepo, invitations } = setup();
    await expect(service.signIn(await input("signup"))).rejects.toMatchObject({ code: ErrorCode.AUTH_PILOT_INVITATION_REQUIRED });
    expect(invitations.findInvited).toHaveBeenCalledWith("student@example.com");
    expect(usersRepo.createService).not.toHaveBeenCalled();
  });

  it("creates an invited account with the first-login name and links Apple", async () => {
    const { service, usersRepo, invitations, authAccounts } = setup();
    invitations.findInvited.mockResolvedValue({ role: "student" });
    const body = { ...(await input("signup")), fullName: "Ada Yılmaz" };

    await service.signIn(body);
    expect(usersRepo.createService).toHaveBeenCalledWith(expect.objectContaining({
      email: "student@example.com", displayName: "Ada Yılmaz", emailVerifiedAt: expect.any(Date),
    }));
    expect(usersRepo.createService.mock.calls[0]![0]).not.toHaveProperty("roles");
    expect(invitations.deleteByEmail).toHaveBeenCalledWith("student@example.com");
    expect(authAccounts.create).toHaveBeenCalledWith(expect.objectContaining({ provider: AuthProvider.APPLE }));
  });

  it("never uses a relay address as the display name", async () => {
    const { service, usersRepo } = setup({}, { pilot: false });
    await service.signIn(await input("signup", { email: "x7kq2@privaterelay.appleid.com", is_private_email: "true" }));
    expect(usersRepo.createService).toHaveBeenCalledWith(expect.objectContaining({ displayName: "Yoldaş" }));
  });

  it("stores the refresh token from the code exchange when the Apple key is configured", async () => {
    const { service, account, authAccounts } = setup({
      APPLE_TEAM_ID: "QPS4C2DR25", APPLE_SIGN_IN_KEY_ID: "KEY123", APPLE_SIGN_IN_PRIVATE_KEY: applePem,
    });
    authAccounts.findByProviderSubject.mockResolvedValue(account);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ refresh_token: "apple-refresh" })));
    vi.stubGlobal("fetch", fetchMock);

    await service.signIn(await input("login"));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const form = init.body as URLSearchParams;
    expect(url).toBe(`${APPLE_ISSUER}/auth/token`);
    expect(form.get("client_id")).toBe(BUNDLE);
    expect(form.get("code")).toBe("apple-code");
    expect(form.get("client_secret")?.split(".")).toHaveLength(3);
    expect(authAccounts.saveRefreshToken).toHaveBeenCalledWith("acc-1", "apple-refresh", BUNDLE);
  });

  it("still signs in when Apple's token endpoint fails", async () => {
    const { service, account, authAccounts } = setup({
      APPLE_TEAM_ID: "QPS4C2DR25", APPLE_SIGN_IN_KEY_ID: "KEY123", APPLE_SIGN_IN_PRIVATE_KEY: applePem,
    });
    authAccounts.findByProviderSubject.mockResolvedValue(account);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));

    await expect(service.signIn(await input("login"))).resolves.toBeDefined();
    expect(authAccounts.saveRefreshToken).not.toHaveBeenCalled();
  });
});

describe("AppleAuthService.revoke", () => {
  it("revokes the refresh token with an ES256 client secret for the issuing bundle", async () => {
    const { service } = setup({
      APPLE_TEAM_ID: "QPS4C2DR25", APPLE_SIGN_IN_KEY_ID: "KEY123", APPLE_SIGN_IN_PRIVATE_KEY: applePem.replace(/\n/g, "\\n"),
    });
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await service.revoke("apple-refresh", `${BUNDLE}.development`);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const form = init.body as URLSearchParams;
    expect(url).toBe(`${APPLE_ISSUER}/auth/revoke`);
    expect(Object.fromEntries(form)).toMatchObject({
      client_id: `${BUNDLE}.development`, token: "apple-refresh", token_type_hint: "refresh_token",
    });
    const [header, claims] = form.get("client_secret")!.split(".").slice(0, 2)
      .map((part) => JSON.parse(Buffer.from(part, "base64url").toString()) as Record<string, unknown>);
    expect(header).toMatchObject({ alg: "ES256", kid: "KEY123" });
    expect(claims).toMatchObject({ iss: "QPS4C2DR25", aud: APPLE_ISSUER, sub: `${BUNDLE}.development` });
  });

  it("throws when Apple refuses, so the caller can log it", async () => {
    const { service } = setup({
      APPLE_TEAM_ID: "QPS4C2DR25", APPLE_SIGN_IN_KEY_ID: "KEY123", APPLE_SIGN_IN_PRIVATE_KEY: applePem,
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 400 })));
    await expect(service.revoke("apple-refresh", BUNDLE)).rejects.toThrow("HTTP 400");
  });
});
