import { describe, expect, it } from "vitest";
import { STUDENT_PREMIUM_BENEFITS } from "@mentor/core";
import emailEn from "../../../api/src/i18n/locales/en/notifications.json";
import emailTr from "../../../api/src/i18n/locales/tr/notifications.json";
import { premiumEn } from "../../../mobile/src/i18n/premium-en";
import { premiumTr } from "../../../mobile/src/i18n/premium-tr";
import en from "../../messages/en.json";
import tr from "../../messages/tr.json";
import { PAYWALL_BENEFITS, orderPaywallBenefits } from "./paywall-benefits";

describe("orderPaywallBenefits", () => {
  it("keeps the default order with no highlight when no feature opened the paywall", () => {
    expect(orderPaywallBenefits(undefined)).toEqual({
      order: PAYWALL_BENEFITS,
      highlighted: undefined,
    });
  });

  it("lifts the row of the feature the student reached for", () => {
    expect(orderPaywallBenefits("session.reflection")).toEqual({
      order: ["daily", "coach", "analysis", "plan"],
      highlighted: "daily",
    });
    expect(orderPaywallBenefits("coach.chat").highlighted).toBe("coach");
    expect(orderPaywallBenefits("vision.note").order[0]).toBe("plan");
    expect(orderPaywallBenefits("ghost.narration").order[0]).toBe("analysis");
  });

  it("leaves the list untouched for a feature with no row", () => {
    for (const feature of ["mentorship.brief", "photo.categorize"] as const) {
      expect(orderPaywallBenefits(feature)).toEqual({
        order: PAYWALL_BENEFITS,
        highlighted: undefined,
      });
    }
  });
});

describe("Premium copy parity", () => {
  it.each([
    { lang: "tr", web: tr.paywall, mobile: premiumTr, email: emailTr.email.paymentsWelcome.benefits },
    { lang: "en", web: en.paywall, mobile: premiumEn, email: emailEn.email.paymentsWelcome.benefits },
  ])("matches the web paywall in mobile and in the welcome email ($lang)", ({ web, mobile, email }) => {
    for (const benefit of STUDENT_PREMIUM_BENEFITS) {
      const label = web[`benefit_${benefit}_title`];
      expect(mobile[`benefit_${benefit}`]).toBe(label);
      expect(email[benefit]).toBe(label);
    }
    expect(mobile.benefit_daily).toBe(web.benefit_daily_title);
    expect(mobile.subtitle).toBe(web.subtitle);
  });
});
