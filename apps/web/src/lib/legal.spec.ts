import { describe, expect, it } from "vitest";

import { LEGAL_DOCUMENTS, LEGAL_SLUGS, PLACEHOLDER_MARKER, publishedLegalDocs } from "./legal";

describe("legal document registry", () => {
  it("refuses to publish incomplete FINAL documents through the build-time sitemap", () => {
    const document = LEGAL_DOCUMENTS["kvkk-aydinlatma"];
    const original = document.en.body;
    try {
      document.en.body += PLACEHOLDER_MARKER;
      expect(() => publishedLegalDocs()).toThrow("placeholders");
    } finally {
      document.en.body = original;
    }
  });
  it("publishes all six complete documents in both locales", () => {
    expect(LEGAL_SLUGS).toHaveLength(6);
    expect(new Set(LEGAL_SLUGS).size).toBe(6);

    for (const slug of LEGAL_SLUGS) {
      const document = LEGAL_DOCUMENTS[slug];
      expect(document.status).toBe("FINAL");
      expect(document.tr.body).not.toContain(PLACEHOLDER_MARKER);
      expect(document.en.body).not.toContain(PLACEHOLDER_MARKER);
      expect(document.tr.body.length).toBeGreaterThan(300);
      expect(document.en.body.length).toBeGreaterThan(300);
    }
  });

  // App Store guideline 1.2: an app with user content needs terms that say this.
  it("has no tolerance for objectionable content or abusive users in the terms", () => {
    const terms = LEGAL_DOCUMENTS["kullanim-kosullari"];
    expect(terms.tr.body).toContain("hiçbir hoşgörü gösterilmez");
    expect(terms.en.body).toContain("no tolerance for objectionable content or abusive users");
  });

  it("identifies the data controller and application channel in the binding notice", () => {
    const notice = LEGAL_DOCUMENTS["kvkk-aydinlatma"].tr.body;

    expect(notice).toContain("Yunus Emre Erkesikbaş");
    expect(notice).toContain("Mustafa Sabri Küçükaşçı Caddesi No: 28/B");
    expect(notice).toContain("destek@puhukoc.com");
  });
});
