import { describe, expect, it } from "vitest";
import tr from "../../../i18n/locales/tr/notifications.json";
import en from "../../../i18n/locales/en/notifications.json";
import { renderEmail, type EmailLang } from "./email-render";

const APP = "https://puhukoc.com";
const locales = { tr, en } as const;

/** Real copy with nestjs-i18n-style `{arg}` interpolation; `""` for a missing key. */
function makeT(lang: EmailLang, calls: string[] = []) {
  return (key: string, args: Record<string, unknown> = {}) => {
    calls.push(key);
    const value = key.split(".").reduce<unknown>(
      (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
      locales[lang],
    );
    if (typeof value !== "string") return "";
    return value.replace(/\{(\w+)\}/g, (m, name: string) => (name in args ? String(args[name]) : m));
  };
}

function render(template: string, vars: Record<string, unknown> = {}, lang: EmailLang = "tr", calls?: string[]) {
  return renderEmail({ template, vars, lang, appUrl: APP, t: makeT(lang, calls) });
}

const buttons = (html: string) => html.match(/data-email-button/g) ?? [];

describe("renderEmail", () => {
  it("verify email has one button to the link and the fallback line", () => {
    const link = "https://puhukoc.com/eposta-dogrula?token=x";
    const { html, subject } = render("identity.verify-email", { displayName: "Selin", link });
    expect(subject).toBe("E-postanı doğrula");
    expect(html.split(`href="${link}"`)).toHaveLength(3);
    expect(buttons(html)).toHaveLength(1);
    expect(html).toContain("#55ACEE");
    expect(html).toContain("Merhaba Selin, hesabını");
    expect(html).toContain(`src="${APP}/img/email/puhukoc-wordmark.png" width="122" height="30" alt="PuhuKoç"`);
  });

  it("coach digest fills count, names and the list", () => {
    const { html, subject } = render("mentorship.risk-digest", {
      displayName: "Ayşe", count: 2, names: "Selin, Mert", studentNames: ["Selin", "Mert"],
    });
    expect(subject).toBe("Bugün bakmaya değer 2 öğrenci");
    expect(html).toContain("Selin, Mert son günlerde");
    expect(html.match(/data-email-student/g)).toHaveLength(2);
    expect(html).toContain("#26377F");
    expect(html).toContain(`href="${APP}/kocluk"`);
    expect(html).not.toMatch(/\{(count|names|hello|name|displayName)\}/);
  });

  it("followup due fills count", () => {
    expect(render("mentorship.followup-due", { count: 4, displayName: "Ayşe" }).subject).toBe("Bugün 4 takibin var");
  });

  it("dunning shows the date once", () => {
    const { html } = render("payments.dunning", { displayName: "Selin", graceUntil: "2026-11-12T10:00:00Z" });
    expect(html.split("12 Kasım 2026")).toHaveLength(2);
    expect(html).toContain(`href="${APP}/abonelik"`);
  });

  it("dunning without a date", () => {
    const { html } = render("payments.dunning", { graceUntil: "nope" });
    expect(html).not.toContain("Premium'un açık kalacağı son gün");
    expect(html).not.toContain("Invalid");
  });

  it("greets without a name", () => {
    const calls: string[] = [];
    const { html } = render("coaching.daily-reminder", { displayName: "" }, "tr", calls);
    expect(calls).toContain("email.common.hello");
    expect(calls).not.toContain("email.common.helloName");
    expect(html).toContain("Merhaba, kendine");
  });

  it("escapes student names", () => {
    const { html, text } = render("mentorship.risk-digest", {
      displayName: "Ayşe", count: 1, names: "<script>x</script>", studentNames: ["<script>x</script>"],
    });
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;x");
    expect(text).toContain("<script>x</script>");
  });

  it.each([
    ["payments.dunning", "/en/subscription"],
    ["payments.subscription-welcome", "/en/dashboard"],
    ["coaching.daily-reminder", "/en/dashboard"],
    ["mentorship.risk-digest", "/en/coaching/students"],
    ["mentorship.followup-due", "/en/coaching/students"],
  ])("english links: %s", (template, path) => {
    const { html } = render(template, { count: 1, names: "A", studentNames: ["A"] }, "en");
    expect(html).toContain(`href="${APP}${path}"`);
    expect(html).toContain('lang="en"');
  });

  it("notification footer links to preferences", () => {
    expect(render("coaching.daily-reminder").html).toContain(`${APP}/profil#notification-settings`);
    expect(render("mentorship.followup-due", { count: 1 }).html).toContain(`${APP}/profil#notification-settings`);
    expect(render("identity.verify-email", { link: "https://puhukoc.com/x" }).html).not.toContain("notification-settings");
  });

  it.each(["tr", "en"] as const)("shows the five student Premium benefits in both formats (%s)", (lang) => {
    const { html, text } = render("payments.subscription-welcome", { displayName: "Selin" }, lang);
    const benefits = locales[lang].email.paymentsWelcome.benefits;
    const ordered = [benefits.coach, benefits.notebook, benefits.analysis, benefits.plan, benefits.adfree];

    expect(html).toContain(`${APP}/mascot/puhu/puhu-premium-hero.png`);
    expect(html).toContain("PREMIUM");
    expect(html.match(/data-email-benefit/g)).toHaveLength(5);
    expect(text.match(/^- .+$/gm)).toEqual(ordered.map((benefit) => `- ${benefit}`));
    for (const benefit of ordered) expect(html).toContain(benefit);
    expect(html).toContain(`${APP}${lang === "tr" ? "/abonelik" : "/en/subscription"}`);
    expect(buttons(html)).toHaveLength(1);
  });

  it("drops an unsafe link instead of rendering it", () => {
    const { html, text } = render("identity.reset-password", { link: "javascript:alert(1)" });
    expect(html).not.toContain("javascript:");
    expect(text).not.toContain("javascript:");
    expect(buttons(html)).toHaveLength(0);
  });

  it("signup invitation renders subject, CTA and the link", () => {
    const link = "https://puhukoc.com/kayit?davet=1";
    const { html, subject } = render("identity.signup-invitation", { link });
    expect(subject).toBe("Pencerenin ışığı yandı, davetin geldi!");
    expect(html).toContain("Hesabımı aç");
    expect(html).toContain(`href="${link}"`);
    expect(buttons(html)).toHaveLength(1);
    // Bubble, heading and body each say something different: the body's opener appears once.
    expect(html).toContain("Davetin geldi!");
    expect(html).toContain("Yerin hazır!");
    expect(html.split("Sıra sana geldi!")).toHaveLength(2);
  });

  it("signup invitation renders the EN bubble and heading", () => {
    const { html, subject } = render("identity.signup-invitation", { link: "https://puhukoc.com/en/signup?davet=1" }, "en");
    expect(subject).toBe("Your window is lit, your invite is here!");
    expect(html).toContain("Your invite is here!");
    expect(html).toContain("Your spot is ready!");
    expect(html).toContain("Open my account");
  });

  it("unknown template", () => {
    const { html, subject } = render("x.y");
    expect(subject).toBe("PuhuKoç");
    expect(buttons(html)).toHaveLength(0);
  });

  it("text version", () => {
    const { text } = render("payments.subscription-welcome", { displayName: "Selin" });
    expect(text).toContain("Premium'a hoş geldin!");
    expect(text).toContain("Merhaba Selin, Premium açıldı.");
    expect(text).toContain("Paneli aç");
    expect(text).toContain(`${APP}/panel`);
    expect(text).not.toContain("<");
  });
});
