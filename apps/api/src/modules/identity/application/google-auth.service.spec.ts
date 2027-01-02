import { describe, expect, it, vi } from "vitest";
import { googleOAuthStartQuerySchema } from "@mentor/validation";
import { ErrorCode } from "../../../common/errors/error-code";
import { AuthProvider, UserStatus } from "../domain/identity.constants";
import {
  GoogleAuthService,
  type GoogleOAuthProfile,
  signGoogleOAuthState,
  type GoogleOAuthState,
  verifyGoogleOAuthState,
} from "./google-auth.service";

const STATE: GoogleOAuthState = {
  nonce: "nonce-1234567890",
  mode: "signup",
  locale: "tr",
  returnTo: "/dashboard",
  kvkkAccepted: true,
  termsAccepted: true,
  ageEligibilityConfirmed: true,
  expiresAt: Date.now() + 60_000,
};

describe("Google OAuth state", () => {
  it("round-trips signed state", () => {
    const cookie = signGoogleOAuthState(STATE, "secret");

    expect(verifyGoogleOAuthState(cookie, "secret")).toEqual(STATE);
  });

  it("rejects tampered state", () => {
    const cookie = signGoogleOAuthState(STATE, "secret");

    expect(verifyGoogleOAuthState(`${cookie}x`, "secret")).toBeNull();
  });
});

describe("Google OAuth status", () => {
  it("requires the admin flag and credentials", async () => {
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => false } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.status()).resolves.toEqual({
      enabled: false,
      mobileEnabled: false,
      flagEnabled: false,
      configured: true,
    });
  });

  it("explains when credentials are missing", async () => {
    const service = new GoogleAuthService(
      { get: () => undefined } as never,
      { get: async () => true } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.status()).resolves.toEqual({
      enabled: false,
      mobileEnabled: false,
      flagEnabled: true,
      configured: false,
    });
  });

  it("is enabled when the admin flag and credentials are present", async () => {
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => true } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.status()).resolves.toEqual({
      enabled: true,
      mobileEnabled: true,
      flagEnabled: true,
      configured: true,
    });
  });

  it("rejects callback while the admin flag is disabled", async () => {
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => false } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const exchangeCode = vi.fn();
    (
      service as unknown as {
        exchangeCode: typeof exchangeCode;
      }
    ).exchangeCode = exchangeCode;

    await expect(service.callback("code", STATE)).rejects.toMatchObject({
      code: ErrorCode.AUTH_GOOGLE_UNAVAILABLE,
    });
    expect(exchangeCode).not.toHaveBeenCalled();
  });

  it("maps Google token exchange failures to an auth error", async () => {
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => true } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    (
      service as unknown as {
        client: () => { getToken: () => Promise<never> };
      }
    ).client = () => ({
      getToken: async () => {
        throw new Error("invalid_grant");
      },
    });

    await expect(
      (
        service as unknown as {
          exchangeCode: (code: string) => Promise<GoogleOAuthProfile>;
        }
      ).exchangeCode("code"),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTH_GOOGLE_STATE_INVALID,
    });
  });
});

describe("Google OAuth linking", () => {
  const LOGIN: GoogleOAuthState = { ...STATE, mode: "login", kvkkAccepted: false, termsAccepted: false, ageEligibilityConfirmed: false };

  function makeExisting(over: { emailVerifiedAt?: Date | null; status?: UserStatus; payload?: Record<string, unknown> } = {}) {
    const user = {
      id: "user-1",
      email: "student@gmail.com",
      displayName: "Student",
      roles: ["STUDENT"],
      status: over.status ?? UserStatus.ACTIVE,
      organizationId: null,
      emailVerifiedAt: over.emailVerifiedAt === undefined ? new Date() : over.emailVerifiedAt,
      createdAt: new Date(),
    };
    const authAccounts = {
      findByProviderSubject: vi.fn(async () => undefined),
      findByUserProvider: vi.fn(async () => undefined as unknown),
      create: vi.fn(async () => undefined as unknown),
    };
    const tokens = { issue: vi.fn(async () => ({ accessToken: "a" })) };
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => true } as never,
      { findByEmailService: vi.fn(async () => user), findByIdService: vi.fn(async () => user) } as never,
      authAccounts as never,
      tokens as never,
      { getPublicUrl: vi.fn() } as never,
      {} as never,
      {} as never,
    );
    (service as unknown as { client: unknown }).client = () => ({
      getToken: async () => ({ tokens: { id_token: "t" } }),
      verifyIdToken: async () => ({
        getPayload: () => ({ sub: "new-sub", email: user.email, email_verified: true, name: "Student", ...over.payload }),
      }),
    });
    return { service, authAccounts, tokens, user };
  }

  it("links a verified Gmail address to its existing account and signs in", async () => {
    const { service, authAccounts, tokens, user } = makeExisting();

    await expect(service.callback("code", LOGIN)).resolves.toMatchObject({ user: { id: user.id } });
    expect(authAccounts.create).toHaveBeenCalledWith({
      userId: user.id, provider: AuthProvider.GOOGLE, providerSubject: "new-sub", providerEmail: user.email,
    });
    expect(tokens.issue).toHaveBeenCalledOnce();
  });

  it("links a Workspace address, which Google hosts too", async () => {
    const { service, authAccounts } = makeExisting({ payload: { email: "student@okul.test", hd: "okul.test" } });

    await expect(service.callback("code", LOGIN)).resolves.toBeDefined();
    expect(authAccounts.create).toHaveBeenCalledOnce();
  });

  it.each([
    ["our account never verified its email", { emailVerifiedAt: null }],
    ["Google does not host the address", { payload: { email: "student@outlook.test" } }],
  ])("asks for the password when %s", async (_why, over) => {
    const { service, authAccounts, tokens } = makeExisting(over);

    await expect(service.callback("code", LOGIN)).rejects.toMatchObject({ code: ErrorCode.AUTH_GOOGLE_LINK_REQUIRED });
    expect(authAccounts.create).not.toHaveBeenCalled();
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it("does not link a suspended account", async () => {
    const { service, authAccounts } = makeExisting({ status: UserStatus.SUSPENDED });

    await expect(service.callback("code", LOGIN)).rejects.toMatchObject({ code: ErrorCode.AUTH_ACCOUNT_SUSPENDED });
    expect(authAccounts.create).not.toHaveBeenCalled();
  });

  it("rejects when the email account is already linked to another Google subject", async () => {
    const { service, authAccounts, tokens, user } = makeExisting();
    authAccounts.create.mockRejectedValue(Object.assign(new Error("unique"), { code: "23505" }));
    authAccounts.findByUserProvider.mockResolvedValue({
      userId: user.id, provider: AuthProvider.GOOGLE, providerSubject: "other-sub",
    });

    await expect(service.callback("code", LOGIN)).rejects.toMatchObject({ code: ErrorCode.AUTH_GOOGLE_LINK_CONFLICT });
    expect(tokens.issue).not.toHaveBeenCalled();
  });
});

describe("Google OAuth invited signup", () => {
  function makeSignup(role: "student" | "coach", profileEmail = "ayse@ornek.com") {
    const usersRepo = {
      findByEmailService: vi.fn(async () => undefined),
      createService: vi.fn(async (input: Record<string, unknown>) => ({
        id: "user-1",
        email: input.email,
        roles: input.roles ?? ["STUDENT"],
        organizationId: null,
        displayName: "Ayşe",
        createdAt: new Date(),
        emailVerifiedAt: new Date(),
      })),
    };
    const invitations = {
      findInvited: vi.fn(async () => ({ role })),
      deleteByEmail: vi.fn(async () => undefined),
    };
    const authAccounts = { findByProviderSubject: vi.fn(async () => undefined), create: vi.fn(async () => undefined) };
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => true } as never,
      usersRepo as never,
      authAccounts as never,
      { issue: vi.fn(async () => ({})) } as never,
      { getPublicUrl: vi.fn() } as never,
      {} as never,
      invitations as never,
    );
    (service as unknown as { exchangeCode: unknown }).exchangeCode = async () => ({
      sub: "sub-1",
      email: profileEmail,
      emailVerified: true,
      displayName: "Ayşe",
    });
    return { usersRepo, invitations, authAccounts, service };
  }

  it("invited coach via Google becomes COACH and the invitation is deleted", async () => {
    const { usersRepo, invitations, service } = makeSignup("coach");

    await service.callback("code", STATE);

    expect(usersRepo.createService).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ["STUDENT", "COACH"] }),
    );
    expect(invitations.deleteByEmail).toHaveBeenCalledWith("ayse@ornek.com");
  });

  it("still signs up and links Google when invitation cleanup rejects", async () => {
    const { invitations, authAccounts, service } = makeSignup("student");
    invitations.deleteByEmail.mockRejectedValue(new Error("db down"));

    await expect(service.callback("code", STATE)).resolves.toBeDefined();
    expect(authAccounts.create).toHaveBeenCalled();
  });

  it("invited student via Google stays a student", async () => {
    const { usersRepo, invitations, service } = makeSignup("student");

    await service.callback("code", STATE);

    expect(usersRepo.createService.mock.calls[0]![0]).not.toHaveProperty("roles");
    expect(invitations.deleteByEmail).toHaveBeenCalledWith("ayse@ornek.com");
  });

  it("normalizes the Google profile email (trim + lower-case) before admission", async () => {
    const service = new GoogleAuthService(
      { get: () => "configured" } as never,
      { get: async () => true } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    (service as unknown as { client: unknown }).client = () => ({
      getToken: async () => ({ tokens: { id_token: "t" } }),
      verifyIdToken: async () => ({
        getPayload: () => ({ sub: "s", email: " Ayse@Ornek.COM ", email_verified: true, name: "Ayşe" }),
      }),
    });

    await expect(
      (service as unknown as { exchangeCode: (c: string) => Promise<GoogleOAuthProfile> }).exchangeCode("c"),
    ).resolves.toMatchObject({ email: "ayse@ornek.com" });
  });
});

describe("Google OAuth redirect", () => {
  const service = new GoogleAuthService(
    { get: () => "http://localhost:3000" } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  it("keeps users without usernames in onboarding", () => {
    expect(
      service.redirectUrl(STATE, {
        examType: "KPSS",
        username: null,
      } as never),
    ).toBe("http://localhost:3000/baslangic");
  });

  it.each([
    "/masaya-katil?kod=MASA-A1B2C3",
    "/en/join-room?kod=MASA-A1B2C3",
  ])("accepts a localized invitation through OAuth entry and return: %s", (returnTo) => {
    expect(googleOAuthStartQuerySchema.parse({ returnTo }).returnTo).toBe(returnTo);
    expect(service.redirectUrl({ ...STATE, returnTo }, { examType: "KPSS", username: "student" } as never))
      .toBe(`http://localhost:3000${returnTo}`);
  });

  it.each([
    "//example.test/masaya-katil?kod=MASA-A1B2C3",
    "/masaya-katil?kod=MASA-A1B2C3&next=//example.test",
  ])("rejects an unsafe OAuth invitation destination: %s", (returnTo) => {
    expect(googleOAuthStartQuerySchema.safeParse({ returnTo }).success).toBe(false);
    expect(service.redirectUrl({ ...STATE, returnTo }, { examType: "KPSS", username: "student" } as never))
      .toBe("http://localhost:3000/dashboard");
  });
});
