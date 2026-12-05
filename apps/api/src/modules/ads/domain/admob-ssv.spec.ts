import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseAdmobSsv, parseAllowedRewardedUnits, verifyAdmobSignature } from "./admob-ssv";

const USER = "11111111-1111-4111-8111-111111111111";
const CUSTOM = "22222222-2222-4222-8222-222222222222";

function keyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  return { privateKey, publicPem: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

const message =
  `ad_network=5450213213286189855&ad_unit=1234567890&custom_data=${CUSTOM}&reward_amount=25` +
  `&reward_item=Coin%20%C3%B6d%C3%BCl&timestamp=1764763200000&transaction_id=tx-1&user_id=${USER}`;

describe("parseAdmobSsv", () => {
  it("parses the signed message from the raw query", () => {
    const raw = `${message}&signature=abc_DEF-123&key_id=3335741209`;
    const parsed = parseAdmobSsv(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.message).toBe(decodeURIComponent(message));
    expect(parsed?.message).toContain("reward_item=Coin ödül");
    expect(parsed).toMatchObject({
      signature: "abc_DEF-123",
      keyId: "3335741209",
      adUnit: "1234567890",
      customData: CUSTOM,
      userId: USER,
      transactionId: "tx-1",
    });
  });

  it("verifies a signature made over the decoded text", () => {
    const { privateKey, publicPem } = keyPair();
    const decoded = decodeURIComponent(message);
    const sig = sign("sha256", Buffer.from(decoded), privateKey).toString("base64url");
    const parsed = parseAdmobSsv(`${message}&signature=${sig}&key_id=1`);
    expect(parsed).not.toBeNull();
    expect(verifyAdmobSignature(parsed!.message, parsed!.signature, publicPem)).toBe(true);
  });

  it("returns null for a duplicate key inside the signed part", () => {
    expect(parseAdmobSsv(`${message}&ad_unit=999&signature=abc&key_id=1`)).toBeNull();
  });

  it("never reads a field that exists only after the signature", () => {
    const without = message.replace(`custom_data=${CUSTOM}&`, "");
    expect(parseAdmobSsv(`${without}&signature=abc&key_id=1&custom_data=X`)?.customData).toBe("");
  });

  it("never lets a re-encoded ampersand swap a field", () => {
    const attack = `ad_network=N%26ad_unit%3DATT&custom_data=S&ad_unit=OURS&transaction_id=t&user_id=u&signature=abc&key_id=1`;
    const parsed = parseAdmobSsv(attack);
    expect(parsed === null || parsed.adUnit !== "OURS").toBe(true);
  });

  it("returns null for a malformed percent escape", () => {
    expect(parseAdmobSsv(`${message}&x=%E0%A4%A&signature=abc&key_id=1`)).toBeNull();
  });

  it("returns null when signature, key_id, ad_unit or transaction_id is missing", () => {
    expect(parseAdmobSsv(`${message}&key_id=1`)).toBeNull();
    expect(parseAdmobSsv(`${message}&signature=abc`)).toBeNull();
    expect(parseAdmobSsv(`${message}&signature=&key_id=1`)).toBeNull();
    expect(parseAdmobSsv(`${message.replace("ad_unit=1234567890&", "")}&signature=abc&key_id=1`)).toBeNull();
    expect(parseAdmobSsv(`${message.replace("transaction_id=tx-1&", "")}&signature=abc&key_id=1`)).toBeNull();
  });

  it("parses AdMob's Verify URL probe, which has no user_id or custom_data", () => {
    const probe = "ad_network=5450213213286189855&ad_unit=1234567890&reward_amount=1&reward_item=Reward" +
      "&timestamp=1764763200000&transaction_id=123456789&signature=abc&key_id=1";
    expect(parseAdmobSsv(probe)).toMatchObject({ customData: "", userId: "", transactionId: "123456789" });
  });
});

describe("verifyAdmobSignature", () => {
  const { privateKey, publicPem } = keyPair();
  const signature = sign("sha256", Buffer.from(message), privateKey).toString("base64url");

  it("accepts a valid signature", () => {
    expect(verifyAdmobSignature(message, signature, publicPem)).toBe(true);
  });
  it("rejects a tampered message", () => {
    expect(verifyAdmobSignature(message.replace("reward_amount=25", "reward_amount=2500"), signature, publicPem)).toBe(false);
  });
  it("rejects a signature from another key", () => {
    expect(verifyAdmobSignature(message, signature, keyPair().publicPem)).toBe(false);
  });
  it("returns false for a garbage signature without throwing", () => {
    expect(verifyAdmobSignature(message, "!!not-a-signature!!", publicPem)).toBe(false);
    expect(verifyAdmobSignature(message, signature, "not a pem")).toBe(false);
  });
});

describe("parseAllowedRewardedUnits", () => {
  it("keeps the digits of full and bare ids", () => {
    expect(parseAllowedRewardedUnits("ca-app-pub-123~456/7890,1234")).toEqual(["7890", "1234"]);
  });
  it("trims and drops empties", () => {
    expect(parseAllowedRewardedUnits(" 7890 , ,ca-app-pub-1/22,")).toEqual(["7890", "22"]);
  });
  it("is empty for an unset or blank list", () => {
    expect(parseAllowedRewardedUnits("")).toEqual([]);
    expect(parseAllowedRewardedUnits(undefined)).toEqual([]);
  });
});
