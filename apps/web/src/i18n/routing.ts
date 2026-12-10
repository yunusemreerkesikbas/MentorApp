import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["tr", "en"],
  defaultLocale: "tr",
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
  alternateLinks: false,
  pathnames: {
    "/": "/",
    /** The 4-slide welcome. `/` is the landing; its "Ücretsiz başla" comes here, then `/kayit`. */
    "/welcome": { tr: "/hosgeldin", en: "/welcome" },
    /** The public page for coaches ("Sabah turu"). Not `/koc` (the AI chat) nor `/koc-ol` (signed-in switch). */
    "/for-coaches": { tr: "/koclar", en: "/coaches" },
    /** Product-led SEO landing pages (TR canonical, EN courtesy noindex). */
    "/pomodoro-timer": { tr: "/pomodoro-sayac", en: "/pomodoro-timer" },
    "/yks-study-program": {
      tr: "/yks-calisma-programi",
      en: "/yks-study-program",
    },
    "/tyt-study-program": {
      tr: "/tyt-calisma-programi",
      en: "/tyt-study-program",
    },
    "/lgs-study-program": {
      tr: "/lgs-calisma-programi",
      en: "/lgs-study-program",
    },
    "/mistake-notebook": {
      tr: "/yanlis-defteri-uygulamasi",
      en: "/mistake-notebook",
    },
    "/study-app": {
      tr: "/ders-calisma-uygulamasi",
      en: "/study-app",
    },
    "/login": { tr: "/giris", en: "/login" },
    "/signup": { tr: "/kayit", en: "/signup" },
    "/verify-email": { tr: "/eposta-dogrula", en: "/verify-email" },
    "/forgot-password": {
      tr: "/sifremi-unuttum",
      en: "/forgot-password",
    },
    "/reset-password": { tr: "/sifre-sifirla", en: "/reset-password" },
    "/account-deletion": { tr: "/hesap-silme", en: "/account-deletion" },
    /** Public support page; the App Store and Play listings point their support URL here. */
    "/support": { tr: "/destek", en: "/support" },
    "/onboarding": { tr: "/baslangic", en: "/onboarding" },
    "/cookie-preferences": {
      tr: "/cerez-tercihleri",
      en: "/cookie-preferences",
    },
    // One dynamic route for all legal documents; the slug itself is not localized (same choice as
    // `/knowledge/[slug]`). Slugs live in `@/lib/legal`.
    "/legal/[slug]": { tr: "/yasal/[slug]", en: "/legal/[slug]" },
    "/dashboard": { tr: "/panel", en: "/dashboard" },
    "/plan": "/plan",
    "/study-session": { tr: "/seans", en: "/study-session" },
    "/study-session/history": {
      tr: "/seans/gecmis",
      en: "/study-session/history",
    },
    /** Study room ("masa") — the shared ground a group co-works at. */
    "/study-session/rooms/[id]": {
      tr: "/seans/masa/[id]",
      en: "/study-session/rooms/[id]",
    },
    /**
     * Invite-link landing. Short on purpose (it gets pasted into chats) and outside the app
     * shell, so it can greet someone who has never signed in.
     */
    "/join-room": { tr: "/masaya-katil", en: "/join-room" },
    /**
     * Friend-invite landing (`/davet/PUHU-XXXXXXXX`). Same idea as `/join-room`: short for pasting
     * into chats, public, outside the app shell. The page itself comes with the landing task.
     */
    "/invite/[code]": { tr: "/davet/[code]", en: "/invite/[code]" },
    "/coach": { tr: "/koc", en: "/coach" },
    /**
     * The HUMAN coach surface (W8). `/koc` above is the AI companion chat — these must never
     * collide, hence `/kocluk` ("coaching") for the roster and `/kocum` ("my coach") for the
     * student's transparency view.
     */
    "/students": { tr: "/kocluk", en: "/coaching/students" },
    /* Before the dynamic sibling on purpose. The App Router resolves the static segment first at
       the filesystem level, and keeping the same order here means the two files read the same way. */
    "/students/profile": {
      tr: "/kocluk/profil",
      en: "/coaching/students/profile",
    },
    "/students/[studentId]": {
      tr: "/kocluk/[studentId]",
      en: "/coaching/students/[studentId]",
    },
    "/students/[studentId]/weekly-reports/[reportId]/print": {
      tr: "/kocluk/[studentId]/haftalik-raporlar/[reportId]/yazdir",
      en: "/coaching/students/[studentId]/weekly-reports/[reportId]/print",
    },
    "/my-coach": { tr: "/kocum", en: "/my-coach" },
    "/my-coach/weekly-reports/[reportId]": {
      tr: "/kocum/haftalik-raporlar/[reportId]",
      en: "/my-coach/weekly-reports/[reportId]",
    },
    "/coach-invitation": { tr: "/kocluk-daveti", en: "/coach-invitation" },
    /** Becoming a coach (self-service registration, no approval) — distinct from ACCEPTING one above. */
    "/coach-application": { tr: "/koc-ol", en: "/become-a-coach" },

    "/coach/chat": { tr: "/koc/sohbet", en: "/coach/chat" },
    "/analysis": { tr: "/analiz", en: "/analysis" },
    "/analysis/recap": {
      tr: "/analiz/haftanin-hikayesi",
      en: "/analysis/weekly-story",
    },
    /** Shown as "Blog" since 2026-09-23; `/bilgi` and `/en/knowledge` redirect here (next.config.ts). */
    "/knowledge": "/blog",
    "/knowledge/[slug]": "/blog/[slug]",
    "/profile": { tr: "/profil", en: "/profile" },
    "/settings": { tr: "/ayarlar", en: "/settings" },
    "/settings/legal/[slug]": {
      tr: "/ayarlar/yasal/[slug]",
      en: "/settings/legal/[slug]",
    },
    "/settings/cookie-preferences": {
      tr: "/ayarlar/cerez-tercihleri",
      en: "/settings/cookie-preferences",
    },
    "/subscription": { tr: "/abonelik", en: "/subscription" },
    "/subscription/result": {
      tr: "/abonelik/sonuc",
      en: "/subscription/result",
    },
    "/notebook": { tr: "/yanlis-defteri", en: "/notebook" },
    "/notebooks": { tr: "/defterlerim", en: "/notebooks" },
    "/notebooks/[notebookId]": {
      tr: "/defterlerim/[notebookId]",
      en: "/notebooks/[notebookId]",
    },
    "/vision-board": { tr: "/hedef", en: "/vision-board" },
    /** Collage editor. `/hedef` stays the data step (map + goal form); this is the optional canvas. */
    "/vision-board/board": { tr: "/hedef/pano", en: "/vision-board/board" },
    "/vision-board/simulation": {
      tr: "/hedef/simulasyon",
      en: "/vision-board/simulation",
    },
    "/discover-community": { tr: "/topluluk", en: "/discover-community" },
    "/community": { tr: "/topluluk/uyeler/panel", en: "/community" },
    "/community/feed": { tr: "/topluluk/akis", en: "/community/feed" },
    "/community/saved": {
      tr: "/topluluk/kayitli",
      en: "/community/saved",
    },
    "/community/leaderboard": {
      tr: "/topluluk/lig",
      en: "/community/league",
    },
    "/community/member/[username]": {
      tr: "/topluluk/uye/[username]",
      en: "/community/member/[username]",
    },
    "/community/message/[threadId]": {
      tr: "/topluluk/mesaj/[threadId]",
      en: "/community/message/[threadId]",
    },
    "/community/question/[threadId]": {
      tr: "/topluluk/soru/[threadId]",
      en: "/community/question/[threadId]",
    },
    "/community/comment/[postId]": {
      tr: "/topluluk/yorum/[postId]",
      en: "/community/comment/[postId]",
    },
    "/community/[slug]": {
      tr: "/topluluk/[slug]",
      en: "/community/[slug]",
    },
    "/community/[slug]/management": {
      tr: "/topluluk/[slug]/yonetim",
      en: "/community/[slug]/management",
    },
    "/forum/question/[id]": {
      tr: "/forum/soru/[id]",
      en: "/forum/question/[id]",
    },
  },
});

export type Locale = (typeof routing.locales)[number];
