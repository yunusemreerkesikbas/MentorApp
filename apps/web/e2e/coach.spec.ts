import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Route,
} from "@playwright/test";
import type {
  AuthUser,
  CoachAccessDto,
  CoachConversationDto,
  CoachMemoryFactDto,
  CoachMessageDto,
  CoachProfileDto,
  TodayPanelResponse,
} from "@mentor/types";
import { IDLE_STREAK } from "./streak.fixture";

const taskId = "33333333-3333-4333-8333-333333333333";
const conversationId = "44444444-4444-4444-8444-444444444444";
const coachApiBase = process.env.QA_STAGE2_API_URL ?? "http://localhost:3001/v1";

const user: AuthUser = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "coach@test.local",
  displayName: "Koç Test",
  username: "coach_test",
  avatarUrl: null,
  bio: null,
  website: null,
  roles: ["STUDENT"],
  organizationId: null,
  examType: "KPSS",
  examVariant: null,
  examDate: "2026-09-06",
  dailyFocusGoalMinutes: null,
  careerGroup: null,
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

/**
 * Returns the history surface for the current viewport and makes sure it is open.
 *
 * The rail is always mounted (`hidden lg:flex`), so on a phone conversation titles and history
 * errors match twice in the DOM while the sheet is open — assertions MUST be scoped to the returned
 * locator or they hit a strict-mode violation. Desktop needs no click: the rail starts expanded.
 */
async function openHistory(page: Page): Promise<Locator> {
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    return page.getByTestId("coach-history-rail");
  }
  await page.getByTestId("coach-history-open").click();
  return page.getByTestId("coach-history-sheet");
}

/** Opens "Puhu’nun ayarları" from the history surface of the current viewport. */
async function openSettings(page: Page): Promise<Locator> {
  const history = await openHistory(page);
  await history.getByRole("button", { name: "Puhu’nun ayarları" }).click();
  return page.getByRole("dialog", { name: "Puhu’nun ayarları" });
}

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

const accessNone: CoachAccessDto = {
  canChat: false,
  mode: "NONE",
  reason: "PAYMENT_PREMIUM_REQUIRED",
};

const pendingToday: TodayPanelResponse = {
  greetingName: "Koç Test",
  motivationalLine: "Bugün tek bir adım yeter.",
  countdown: null,
  streak: IDLE_STREAK,
  tasks: [
    {
      id: taskId,
      title: "Türkçe: 20 paragraf sorusu",
      subject: "Türkçe",
      status: "PENDING",
      sortOrder: 0,
      taskDate: "2026-07-20",
      startTime: null,
      endTime: null,
      description: null,
      topic: null,
      coachNote: null,
      origin: null,
      assignmentGroupId: null,
    durationMinutes: null,
    sessionFocusMinutes: 25,
    },
  ],
  nextAction: {
    kind: "START_TASK",
    title: "Bugünün tek küçük adımı",
    message: "Türkçe göreviyle sakin bir başlangıç yapabilirsin.",
    taskId,
  },
  sessionPresets: [
    { id: "25_5", label: "25 / 5 dk", focusMinutes: 25, breakMinutes: 5 },
  ],
  mood: null,
  focusGoal: { goalMinutes: null, focusMinutesToday: 0 },
  focusingNow: null,
  canLightenPlan: false,
  weeklyRecapPeriod: null,
};

test("coach accepted session uses its actual 80-minute duration", async ({ page }) => {
  const action = { type: "START_PLAN_SESSION" as const, label: "Seansi baslat", payload: { planTaskId: taskId } };
  const messageId = "66666666-6666-4666-8666-666666666666";
  await mockCoachApi(page, {
    today: pendingToday, access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    messages: [{ id: messageId, role: "COACH", content: "Bir adimla baslayabiliriz.", sources: [], feedback: null, createdAt: new Date().toISOString(), action, actionStatus: "PROPOSED" }],
  });
  await page.route(`${coachApiBase}/coach/messages/${messageId}/action`, route => json(route, {
    action, status: "ACCEPTED", resultRefId: "session-80",
    session: { id: "session-80", preset: "custom", plannedFocusMinutes: 80, subject: "Matematik", endedAt: null },
  }));
  await page.goto(`/koc/sohbet?c=${conversationId}`);
  await page.getByRole("button", { name: /Onayla/ }).click();
  await expect(page).toHaveURL(/minutes=80/);
  await expect(page).toHaveURL(/sessionId=session-80/);
  await expect.poll(() => page.evaluate(() => {
    const record = window.localStorage.getItem("mentor.session.active");
    return record ? JSON.parse(record).focusMinutes : null;
  })).toBe(80);
});

test("landing next-action chip pending görevi seansa taşır", async ({
  page,
}) => {
  const api = await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });

  await page.goto("/koc");
  // `/koc` redirects on the client once the RSC payload lands. Under CI's parallel load that
  // measured ~5.5s after `goto` (the 5s default expect timeout), so the navigation gets its own
  // budget. The assertion is that the redirect happens, not how fast.
  await expect(page).toHaveURL(/\/koc\/sohbet/, { timeout: 15_000 });
  await expect(page.getByTestId("coach-empty-landing")).toBeVisible();
  // Masked Puhu speaks for premium.
  await expect(
    page.getByTestId("coach-empty-landing").locator('img[src*="puhu-premium-hero"]'),
  ).toHaveCount(1);

  const chip = page.getByTestId("coach-next-action-chip");
  await expect(chip).toHaveText("Odak seansına başla");
  await expect(chip).toHaveAttribute("href", /\/seans\?.*source=coach/);
  await expect(chip).toHaveAttribute("href", new RegExp(`taskId=${taskId}`));
  expect(api.todayCalls).toBeGreaterThanOrEqual(1);
  expect(api.dailyGreetingCalls).toBe(0);
});

test("dashboard ve koç landing aynı aksiyonu gösterir; dashboard bugün verisini yalnız bir kez ister", async ({
  page,
  context,
}) => {
  // Premium on purpose: the greeting is only requested for a user entitled to it, so a free
  // dashboard makes zero calls and the "exactly once" guard below would prove nothing.
  const dashboardApi = await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });
  await page.goto("/panel");

  // The panel's next action is the hero's one play ledge now (APP-103 Faz 2): the same pending task
  // the landing chip starts, named with its own title and the session length it will open with.
  const cta = page.getByTestId("today-path-cta");
  await expect(cta).toHaveAccessibleName("Türkçe: 20 paragraf sorusu · 25 dk başla");
  await expect(cta).toHaveAttribute("href", /source=dashboard/);
  await expect(cta).toHaveAttribute("href", new RegExp(`taskId=${taskId}`));
  expect(dashboardApi.todayCalls).toBe(1);
  // The greeting waits for the shared entitlement read, which may land after the hero paints.
  await expect.poll(() => dashboardApi.dailyGreetingCalls).toBe(1);

  const coachPage = await context.newPage();
  const coachApi = await mockCoachApi(coachPage, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });
  await coachPage.goto("/koc/sohbet");
  await expect(coachPage.getByTestId("coach-next-action-chip")).toHaveAttribute(
    "href",
    /source=coach/,
  );
  expect(coachApi.todayCalls).toBe(1);
  expect(coachApi.dailyGreetingCalls).toBe(0);
});

test("dashboard recap teaser'ı hikâye açıldıktan sonra tekrar-izle kartına döner, kaybolmaz", async ({
  page,
}) => {
  const period = {
    examId: "exam-recap-1",
    startDate: "2026-07-13",
    endDate: "2026-07-19",
    timeZone: "Europe/Istanbul" as const,
    status: "READY" as const,
  };
  const openedKey = `mentor.weekly-recap.opened.v2:${period.startDate}`;
  await mockCoachApi(page, {
    today: { ...pendingToday, weeklyRecapPeriod: period },
  });
  await page.goto("/panel");

  /*
   * The teaser never disappears for a READY week (`weekly-recap-slot.tsx` hides only EMPTY ones).
   * It switches from its "new" copy to a "tekrar izle" (replay) copy once the story itself has
   * rendered: `weekly-recap-shell.tsx` writes the opened flag, not the banner click (APP-129).
   */
  const teaser = page.getByTestId("weekly-recap-teaser-dashboard");
  await expect(teaser).toBeVisible();
  await expect(
    teaser.getByRole("heading", { name: "Haftalık özetin hazır" }),
  ).toBeVisible();

  // The whole card is the link — its accessible name is the dynamic teaser title + message, not
  // a static "open" CTA — so it's found by role alone, scoped to this one card. A click that never
  // reaches the story (navigation prevented here) leaves the week new.
  const open = teaser.getByRole("link");
  await open.evaluate((element) =>
    element.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    }),
  );
  await open.click();
  await expect(
    teaser.getByRole("heading", { name: "Haftalık özetin hazır" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      (key) => window.localStorage.getItem(key),
      openedKey,
    ),
  ).toBeNull();

  // The story rendering marks the week opened; the panel reads that flag on its next mount.
  await page.evaluate((key) => window.localStorage.setItem(key, "1"), openedKey);
  await page.reload();
  const teaserAfterReload = page.getByTestId("weekly-recap-teaser-dashboard");
  await expect(teaserAfterReload).toBeVisible();
  await expect(
    teaserAfterReload.getByRole("heading", {
      name: "Haftalık özetini tekrar izle",
    }),
  ).toBeVisible();
});

test("ilk ziyaret tercih kartı selamlamanın üstüne binmez", async ({ page }) => {
  // The card used to be centred in a box shorter than itself, so it rose over the greeting.
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });
  await page.route(`${coachApiBase}/coach/profile`, (route) =>
    json(route, {
      calibrationStatus: "NOT_STARTED",
      memoryConsent: "PENDING",
      supportPreference: null,
      directnessPreference: null,
      updatedAt: "2026-10-01T10:00:00.000Z",
    }));
  await page.goto("/koc/sohbet");
  const landing = page.getByTestId("coach-empty-landing");
  const card = landing.locator("section").filter({ hasText: "Zorlandığında nasıl destek olayım?" });
  await expect(card).toBeVisible();
  const help = landing.locator("h2").first();
  const helpBox = await help.boundingBox();
  const cardBox = await card.boundingBox();
  expect(cardBox!.y, "card starts below the greeting").toBeGreaterThanOrEqual(helpBox!.y + helpBox!.height);
  await card.getByRole("button", { name: "Şimdilik atla" }).scrollIntoViewIfNeeded();
  await expect(card.getByRole("button", { name: "Şimdilik atla" })).toBeInViewport();
});

test("boş plan için görev ekleme chip'ini gösterir", async ({ page }) => {
  const emptyToday: TodayPanelResponse = {
    ...pendingToday,
    tasks: [],
    nextAction: {
      kind: "ADD_TASK",
      title: "Bugünün tek küçük adımı",
      message: "Bugün için küçük bir görev ekleyebilirsin.",
      taskId: null,
    },
  };
  await mockCoachApi(page, {
    today: emptyToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });
  await page.goto("/koc/sohbet");
  await expect(page.getByTestId("coach-next-action-chip")).toHaveAttribute(
    "href",
    /\/plan\?add=1&source=coach/,
  );
  await expect(page.getByTestId("coach-next-action-chip")).toHaveText(
    "Planına görev ekle",
  );
});

test("tamamlanmış günde next-action chip göstermez", async ({ page }) => {
  const completedToday: TodayPanelResponse = {
    ...pendingToday,
    tasks: [{ ...pendingToday.tasks[0]!, status: "DONE" }],
    nextAction: {
      kind: "DAY_COMPLETE",
      title: "Bugün tamam",
      message: "Bugünkü emeğin yeterli. Şimdi dinlenebilirsin.",
      taskId: null,
    },
  };
  await mockCoachApi(page, {
    today: completedToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
  });
  await page.goto("/koc/sohbet");
  await expect(page.getByTestId("coach-empty-landing")).toBeVisible();
  await expect(page.getByTestId("coach-next-action-chip")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Bugün tek adım ne olsun?" }),
  ).toBeVisible();
});

test("chat hakkı olmayan kullanıcıyı yalnız chat rotasında gate ile karşılar", async ({
  page,
}) => {
  const api = await mockCoachApi(page, { today: pendingToday });

  await page.goto("/koc/sohbet");

  await expect(page.getByRole("heading", { name: "Puhu yanında" })).toBeVisible();
  await expect(page.getByTestId("coach-next-action-chip")).toHaveCount(0);
  await expect(page.getByTestId("coach-empty-landing")).toHaveCount(0);
  expect(api.todayCalls).toBe(0);
});

test("Premium quota keeps history and restores a rejected draft", async ({ page }) => {
  const retryAt = "2026-11-20T10:00:00.000Z";
  await mockCoachApi(page, {
    today: pendingToday,
    access: {
      canChat: false,
      mode: "PREMIUM",
      reason: "AI_CHAT_QUOTA_EXCEEDED",
      dailyMessagesRemaining: 20,
      monthlyMessagesRemaining: 0,
      retryAt,
    },
    conversations: [{
      id: conversationId,
      title: "Eski çalışma planım",
      lastMessageAt: "2026-11-01T10:00:00.000Z",
      messageCount: 1,
      origin: null,
    }],
    messages: [{
      id: "66666666-6666-4666-8666-666666666666",
      role: "COACH",
      content: "Eski yanıt burada.",
      sources: [],
      feedback: null,
      createdAt: "2026-11-01T10:00:00.000Z",
    }],
  });
  const refusal = "Puhu'yla sohbet hakkın doldu. Eski sohbetlerini açabilirsin.";
  await page.route(`${coachApiBase}/coach/chat/stream`, (route) =>
    route.request().method() === "OPTIONS"
      ? json(route, null, 204)
      : json(route, { code: "AI_CHAT_QUOTA_EXCEEDED", message: refusal, details: { retryAt } }, 429),
  );
  await page.goto(`/koc/sohbet?c=${conversationId}`);
  await expect(page.getByText("Eski yanıt burada.")).toBeVisible();
  await expect(page.getByText(/Puhu'yla sohbet hakkın doldu.*20 Kas/)).toBeVisible();
  const input = page.locator("#coach-input");
  await input.fill("Yeni çalışma taslağım");
  await input.press("Enter");
  await expect(page.getByText(refusal, { exact: true })).toBeVisible();
  await expect(input).toHaveValue("Yeni çalışma taslağım");
  await expect(page.getByText("Eski yanıt burada.")).toBeVisible();
});

test("persisted resmî countdown kartını history yüklemesinden sonra yeniden gösterir", async ({
  page,
}) => {
  const conversations: CoachConversationDto[] = [
    {
      id: conversationId,
      title: "KPSS sınav tarihi",
      lastMessageAt: "2026-07-20T09:01:00.000Z",
      messageCount: 2,
      origin: null,
    },
  ];
  const messages: CoachMessageDto[] = [
    {
      id: "66666666-6666-4666-8666-666666666666",
      role: "COACH",
      content: "Resmî sınav tarihini doğrulanmış kartta görebilirsin.",
      sources: [],
      feedback: null,
      createdAt: "2026-07-20T09:01:00.000Z",
      officialCountdown: {
        examType: "KPSS",
        examName: "KPSS Lisans 2026",
        daysRemaining: 48,
        examDateLabel: "6 Eylül 2026",
        source: "ÖSYM",
        sourceUrl: "https://www.osym.gov.tr",
      },
    },
    {
      id: "55555555-5555-4555-8555-555555555555",
      role: "USER",
      content: "KPSS sınavı ne zaman?",
      sources: [],
      feedback: null,
      createdAt: "2026-07-20T09:00:00.000Z",
    },
  ];
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    conversations,
    messages,
  });

  await page.goto(`/koc/sohbet?c=${conversationId}`);

  await expect(page.getByText("48 gün", { exact: true })).toBeVisible();
  await expect(
    page.getByText("KPSS Lisans 2026 · 6 Eylül 2026", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "ÖSYM ↗" })).toHaveAttribute(
    "href",
    "https://www.osym.gov.tr",
  );
});

test("conversation list hatasını gerçek boş durumdan ayırır ve retry eder", async ({
  page,
}) => {
  const api = await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    conversationFailures: 1,
    conversations: [
      {
        id: conversationId,
        title: "Devam eden sohbet",
        lastMessageAt: "2026-07-20T09:01:00.000Z",
        messageCount: 2,
        origin: null,
      },
    ],
  });

  await page.goto("/koc/sohbet");
  const history = await openHistory(page);

  await expect(
    history.getByText("Sohbetlerin şu an yüklenemedi."),
  ).toBeVisible();
  api.allowConversations();
  await history.getByRole("button", { name: "Tekrar dene" }).click();
  await expect(history.getByText("Devam eden sohbet")).toBeVisible();
});

test("history hatasında composerı kilitler ve retry sonrası konuşmayı açar", async ({
  page,
}) => {
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    messageFailures: 1,
    messages: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        role: "COACH",
        content: "Tekrar buradayım.",
        sources: [],
        feedback: null,
        createdAt: "2026-07-20T09:01:00.000Z",
      },
      {
        id: "55555555-5555-4555-8555-555555555555",
        role: "USER",
        content: "Devam edelim.",
        sources: [],
        feedback: null,
        createdAt: "2026-07-20T09:00:00.000Z",
      },
    ],
  });

  await page.goto("/koc/sohbet?c=" + conversationId);

  await expect(
    page.getByText("Sohbet geçmişi şu an yüklenemedi."),
  ).toBeVisible();
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeDisabled();
  await page.getByRole("button", { name: "Tekrar dene" }).click();
  await expect(page.getByText("Tekrar buradayım.")).toBeVisible();
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeEnabled();
});
test("eski mesajları sırayla başa ekler ve görünür konumu korur", async ({
  page,
}) => {
  const recentMessages = makeRecentMessages();
  const oldUser: CoachMessageDto = {
    id: "99999999-9999-4999-8999-999999999999",
    role: "USER",
    content: "En eski soru",
    sources: [],
    feedback: null,
    createdAt: "2026-07-01T10:00:00.000Z",
  };
  const oldCoach: CoachMessageDto = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    role: "COACH",
    content: "En eski yanıt",
    sources: [],
    feedback: null,
    createdAt: "2026-07-01T10:01:00.000Z",
  };

  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    messagePages: {
      1: recentMessages,
      2: [oldCoach, oldUser, recentMessages[0]!],
    },
    messageTotal: 32,
  });

  await page.goto("/koc/sohbet?c=" + conversationId);
  const loadOlder = page.getByRole("button", {
    name: "Daha eski mesajları yükle",
  });
  await expect(loadOlder).toBeVisible();
  await loadOlder.scrollIntoViewIfNeeded();

  const anchor = page.getByText(/Yakın geçmiş ankrajı/);
  const before = await anchor.boundingBox();
  await loadOlder.click();

  await expect(page.getByText("En eski soru", { exact: true })).toHaveCount(1);
  await expect(page.getByText("En eski yanıt", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Yakın geçmiş 0", { exact: false })).toHaveCount(
    1,
  );
  const transcript = await page
    .getByRole("log", { name: "Puhu sohbeti" })
    .textContent();
  expect(transcript?.indexOf("En eski soru")).toBeLessThan(
    transcript?.indexOf("En eski yanıt") ?? -1,
  );

  await expect.poll(async () => {
    const after = await anchor.boundingBox();
    return Math.abs((after?.y ?? 0) - (before?.y ?? 0));
  }).toBeLessThan(20);
});

test("eski sayfa hatasında görünür geçmişi korur ve yeniden dener", async ({
  page,
}) => {
  const recentMessages = makeRecentMessages();
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    messagePages: {
      1: recentMessages,
      2: [
        {
          id: "abababab-abab-4bab-8bab-abababababab",
          role: "USER",
          content: "Retry ile gelen eski mesaj",
          sources: [],
          feedback: null,
          createdAt: "2026-07-01T08:00:00.000Z",
        },
      ],
    },
    messageTotal: 31,
    olderMessageFailures: 1,
  });

  await page.goto("/koc/sohbet?c=" + conversationId);
  const loadOlder = page.getByRole("button", {
    name: "Daha eski mesajları yükle",
  });
  await loadOlder.click();

  await expect(page.getByText("Daha eski mesajlar yüklenemedi.")).toBeVisible();
  await expect(page.getByText(/Yakın geçmiş ankrajı/)).toBeVisible();
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeEnabled();

  await loadOlder.click();
  await expect(page.getByText("Retry ile gelen eski mesaj")).toBeVisible();
});
test("eski sayfa yüklenirken sohbet değişince loading durumunu temizler", async ({
  page,
}) => {
  const firstConversationId = "12121212-1212-4212-8212-121212121212";
  const secondConversationId = "34343434-3434-4434-8434-343434343434";
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    conversations: [
      {
        id: firstConversationId,
        title: "Sayfalı sohbet",
        lastMessageAt: "2026-07-20T09:00:00.000Z",
        messageCount: 31,
        origin: null,
      },
      {
        id: secondConversationId,
        title: "Hızlı sohbet",
        lastMessageAt: "2026-07-20T08:00:00.000Z",
        messageCount: 1,
        origin: null,
      },
    ],
    messagePagesByConversation: {
      [firstConversationId]: {
        1: makeRecentMessages(),
        2: [
          {
            id: "56565656-5656-4656-8656-565656565656",
            role: "USER",
            content: "Geciken eski mesaj",
            sources: [],
            feedback: null,
            createdAt: "2026-07-01T08:00:00.000Z",
          },
        ],
      },
      [secondConversationId]: {
        1: [
          {
            id: "78787878-7878-4878-8878-787878787878",
            role: "COACH",
            content: "Hızlı sohbet hazır",
            sources: [],
            feedback: null,
            createdAt: "2026-07-20T08:00:00.000Z",
          },
        ],
      },
    },
    messagePageDelaysMs: {
      [firstConversationId]: { 2: 1_200 },
    },
    messageTotal: 31,
  });

  await page.goto("/koc/sohbet?c=" + firstConversationId);
  const loadOlder = page.getByRole("button", {
    name: "Daha eski mesajları yükle",
  });
  await loadOlder.click();

  const history = await openHistory(page);
  await history.getByRole("link", { name: /Hızlı sohbet/ }).click();

  await expect(page.getByText("Hızlı sohbet hazır")).toBeVisible();
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Daha eski mesajları yükle" }),
  ).toHaveCount(0);
});
test("yarışan history isteklerinde yalnız son seçilen sohbeti gösterir", async ({
  page,
}) => {
  const firstConversationId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const secondConversationId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    conversations: [
      {
        id: firstConversationId,
        title: "Birinci sohbet",
        lastMessageAt: "2026-07-20T09:00:00.000Z",
        messageCount: 1,
        origin: null,
      },
      {
        id: secondConversationId,
        title: "İkinci sohbet",
        lastMessageAt: "2026-07-20T08:00:00.000Z",
        messageCount: 1,
        origin: null,
      },
    ],
    messagesByConversation: {
      [firstConversationId]: [
        {
          id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          role: "COACH",
          content: "Geç dönen birinci sohbet",
          sources: [],
          feedback: null,
          createdAt: "2026-07-20T09:00:00.000Z",
        },
      ],
      [secondConversationId]: [
        {
          id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
          role: "COACH",
          content: "Son seçilen ikinci sohbet",
          sources: [],
          feedback: null,
          createdAt: "2026-07-20T08:00:00.000Z",
        },
      ],
    },
    messageDelaysMs: { [firstConversationId]: 1_200 },
  });

  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  const firstRequest = page.waitForRequest((request) =>
    request.url().includes(`/${firstConversationId}/messages`),
  );
  await history.getByRole("link", { name: /Birinci sohbet/ }).click();
  await firstRequest;
  await expect(page.getByLabel("Sohbet geçmişin yükleniyor…")).toBeVisible();
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeDisabled();

  const historyAgain = await openHistory(page);
  await historyAgain.getByRole("link", { name: /İkinci sohbet/ }).click();

  await expect(page.getByText("Son seçilen ikinci sohbet")).toBeVisible();
  await page.waitForTimeout(1_300);
  await expect(page.getByText("Geç dönen birinci sohbet")).toHaveCount(0);
});
test("stream hatasında optimistic exchangei geri alır ve metni inputa döndürür", async ({
  page,
}) => {
  await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    streamError: true,
  });
  await page.goto("/koc/sohbet");

  const composer = page.getByLabel("Puhu’ya mesaj yaz");
  await composer.fill("Bu mesajı tekrar deneyeceğim");
  await page.getByRole("button", { name: "Gönder" }).click();

  await expect(
    page.getByText("Yanıt gelmedi. Biraz sonra bir daha deneyelim."),
  ).toBeVisible();
  await expect(composer).toHaveValue("Bu mesajı tekrar deneyeceğim");
  const transcript = page.getByRole("log", { name: "Puhu sohbeti" });
  await expect(
    transcript.getByText("Bu mesajı tekrar deneyeceğim", { exact: true }),
  ).toHaveCount(0);
  await expect(
    transcript.getByText("Yarım yanıt", { exact: true }),
  ).toHaveCount(0);
});
const reviewSeed =
  "Matematik dersindeki Problemler konusu yanlış defterimde tekrar ediyor. Kanıtlara bakıp tek bir sonraki adım önerebilir misin?";
const reviewExamId = "70000000-0000-4000-8000-000000000001";
const reviewUrl = `/koc/sohbet?seed=${encodeURIComponent(reviewSeed)}&contextMockExamId=${reviewExamId}`;
const reviewReply = "Problemlerde bugün 10 soruyla başla.";

test("Puhu’yla değerlendir premium öğrencide kendiliğinden başlar", async ({
  page,
}) => {
  const api = await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
    streamReply: reviewReply,
  });

  await page.goto(reviewUrl);

  await expect(page.getByText(reviewReply)).toBeVisible({ timeout: 15_000 });
  expect(api.streamBodies).toEqual([
    expect.objectContaining({ message: reviewSeed, contextMockExamId: reviewExamId }),
  ]);
});

test("Puhu’yla değerlendir coin öğrencide yalnız mesajı doldurur", async ({
  page,
}) => {
  const api = await mockCoachApi(page, {
    today: pendingToday,
    access: { canChat: true, mode: "COIN", chatCost: 5, freeCoinMessagesRemainingToday: 3 },
    streamReply: reviewReply,
  });

  await page.goto(reviewUrl);

  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toHaveValue(reviewSeed, {
    timeout: 15_000,
  });
  expect(api.streamBodies).toEqual([]);
  await expect(page.locator('img[src*="puhu-premium-hero"]')).toHaveCount(0);
});

/* ── Sohbetlerin ─────────────────────────────────────────────────────────────────────────────── */

const premiumChat: Pick<MockCoachOptions, "today" | "access"> = {
  today: pendingToday,
  access: { canChat: true, mode: "PREMIUM", dailyMessagesRemaining: 10 },
};

function chat(title: string, lastMessageAt: string, more: Partial<CoachConversationDto> = {}): CoachConversationDto {
  const index = (chat.count += 1);
  return {
    id: `70000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title,
    lastMessageAt,
    messageCount: 2,
    origin: null,
    ...more,
  };
}
chat.count = 0;

/** One full page of chats, newest first, all on 2 January 2027 before 14:00 in Istanbul. */
const fullPage = () =>
  Array.from({ length: 20 }, (_, index) =>
    chat(`Sohbet ${index + 1}`, `2027-01-02T09:${String(59 - index).padStart(2, "0")}:00.000Z`));

test("geçmiş, sohbetleri güne göre gruplar", async ({ page }) => {
  await page.clock.setFixedTime("2027-01-02T11:00:00Z");
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [
      chat("Bu haftaya küçük bir plan", "2027-01-02T10:42:00.000Z", { messageCount: 6 }),
      chat("Bugün tek adım ne olsun?", "2027-01-02T06:15:00.000Z", { id: conversationId, messageCount: 4 }),
      chat("Dün akşamki sohbet", "2027-01-01T18:08:00.000Z", { messageCount: 12 }),
      chat("Paragrafta süre yetmiyor", "2026-12-30T12:00:00.000Z", { messageCount: 8 }),
      chat("Türevde hangi sırayla gitsem", "2026-12-18T12:00:00.000Z", {
        messageCount: 6,
        origin: { type: "COMMUNITY_THREAD", refId: taskId, meta: { intent: "STUDY_METHOD", tagSlug: "matematik" } },
      }),
    ],
  });
  await page.goto(`/koc/sohbet?c=${conversationId}`);
  const history = await openHistory(page);

  await expect(history.getByRole("heading", { level: 3 })).toHaveText(["Bugün", "Dün", "Son 7 gün", "Aralık 2026"]);
  const row = (title: string) => history.getByRole("link", { name: new RegExp(title) });
  await expect(row("Bugün tek adım")).toHaveAttribute("aria-current", "true");
  if (isPhone(page)) {
    await expect(row("Bu haftaya")).toContainText("13:42 · 6 mesaj");
    await expect(row("Bugün tek adım")).toContainText("Şu an açık · 4 mesaj");
    await expect(row("Paragrafta")).toContainText("30 Ara Çar · 8 mesaj");
    await expect(row("Türevde")).toContainText("18 Ara · Topluluktan · 6 mesaj");
  } else {
    await expect(row("Bu haftaya")).toContainText("13:42");
    await expect(row("Paragrafta")).toContainText("30 Ara");
    await expect(row("Paragrafta")).not.toContainText("mesaj");
    await expect(row("Türevde")).toContainText("18 Ara");
  }
});

test("daha eski sohbetler yüklenemezse satırlar kalır, sonra gelir", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    conversationPages: { 1: fullPage(), 2: [chat("En eski sohbet", "2026-10-05T09:00:00.000Z")] },
    olderConversationFailures: 1,
  });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  const older = history.getByRole("button", { name: "Daha eskileri göster" });

  await older.click();
  await expect(history.getByText("Daha eski sohbetler yüklenemedi.")).toBeVisible();
  await expect(history.getByRole("link", { name: /^Sohbet / })).toHaveCount(20);
  await older.click();
  await expect(history.getByRole("link", { name: /En eski sohbet/ })).toBeVisible();
  await expect(older).toHaveCount(0);
  await expect(history.getByText("Daha eski sohbetler yüklenemedi.")).toHaveCount(0);
});

test("sayfalar kaydığında daha eski sohbet yine gelir", async ({ page }) => {
  const first = fullPage();
  await mockCoachApi(page, {
    ...premiumChat,
    conversationPages: { 1: first, 2: first, 3: [chat("En eski sohbet", "2026-10-05T09:00:00.000Z")] },
    conversationTotal: 41,
  });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  await history.getByRole("button", { name: "Daha eskileri göster" }).click();
  await expect(history.getByRole("link", { name: /En eski sohbet/ })).toBeVisible();
  await expect(history.getByRole("link")).toHaveCount(21);
});

test("silinemeyen sohbet listede kalır", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [chat("Kalan sohbet", "2027-01-02T09:00:00.000Z")],
    deleteFailures: 1,
  });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  await deleteChat(page, history, "Kalan sohbet");
  await expect(page.getByText("Sohbet şu an silinemedi.")).toBeVisible();
  await expect(history.getByRole("link", { name: /Kalan sohbet/ })).toBeVisible();
});

test("açık sohbet silinince yeni sohbet yazmaya hazır", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [
      chat("Silinen sohbet", "2027-01-02T09:00:00.000Z", { id: conversationId }),
      chat("Öteki sohbet", "2027-01-02T08:00:00.000Z"),
    ],
  });
  await page.goto(`/koc/sohbet?c=${conversationId}`);
  const history = await openHistory(page);
  await deleteChat(page, history, "Silinen sohbet");
  await expect(history.getByRole("link", { name: /Silinen sohbet/ })).toHaveCount(0);
  await expect(history.getByRole("link", { name: /Öteki sohbet/ })).toBeVisible();
  await expect(page).toHaveURL(/\/koc\/sohbet$/);
  await expect(page.getByLabel("Puhu’ya mesaj yaz")).toBeEnabled();
});

test("silme sorusunda Escape yalnız soruyu kapatır", async ({ page }) => {
  test.skip(!isPhone(page), "Masaüstünde liste bir pencere değil.");
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [chat("Kalan sohbet", "2027-01-02T09:00:00.000Z")],
  });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  await history.getByRole("button", { name: '"Kalan sohbet" sohbet seçenekleri' }).click();
  await page.getByRole("menuitem", { name: "Sohbeti sil" }).click();
  const question = page.getByRole("dialog", { name: "Sohbet silinsin mi?" });
  await expect(question).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(history).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(history).toHaveCount(0);
});

test("sohbet yalnız klavyeyle silinir", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [
      chat("Silinen sohbet", "2027-01-02T09:00:00.000Z"),
      chat("Öteki sohbet", "2027-01-02T08:00:00.000Z"),
    ],
  });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  const more = history.getByRole("button", { name: '"Silinen sohbet" sohbet seçenekleri' });
  const remove = page.getByRole("menuitem", { name: "Sohbeti sil" });

  await more.focus();
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  // Outside the modal sheet a screen reader would not find it.
  if (isPhone(page)) await expect(history.getByRole("menuitem", { name: "Sohbeti sil" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(remove).toHaveCount(0);
  await expect(more).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Enter");
  const question = page.getByRole("dialog", { name: "Sohbet silinsin mi?" });
  await expect(question).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(more).toBeFocused();
});

test("bilinmeyen mesaj sayısı 0 diye yazılmaz", async ({ page }) => {
  test.skip(!isPhone(page), "Masaüstünde satırda mesaj sayısı yok.");
  await page.clock.setFixedTime("2027-01-02T11:00:00Z");
  await mockCoachApi(page, {
    ...premiumChat,
    conversations: [chat("Sayısı gelmeyen sohbet", "2027-01-02T10:42:00.000Z", { messageCount: 0 })],
  });
  await page.goto("/koc/sohbet");
  const row = (await openHistory(page)).getByRole("link", { name: /Sayısı gelmeyen/ });
  await expect(row).toContainText("13:42");
  await expect(row).not.toContainText("mesaj");
});

test("boş geçmişte yeni sohbet başlatılır", async ({ page }) => {
  await mockCoachApi(page, { ...premiumChat, conversations: [] });
  await page.goto("/koc/sohbet");
  const history = await openHistory(page);
  await expect(history.getByText("Henüz sohbetin yok")).toBeVisible();
  // On a phone the click also proves that the sheet covers the bottom tabs.
  await history.getByRole("button", { name: "Yeni sohbet" }).click();
  if (isPhone(page)) await expect(history).toHaveCount(0);
});

test.describe("yatay tablet", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

  test("sohbet seçenekleri üzerine gelmeden görünür", async ({ page }) => {
    await mockCoachApi(page, {
      ...premiumChat,
      conversations: [chat("Kalan sohbet", "2027-01-02T09:00:00.000Z")],
    });
    await page.goto("/koc/sohbet");
    const history = await openHistory(page);
    const more = history.getByRole("button", { name: '"Kalan sohbet" sohbet seçenekleri' });
    await expect(more).toHaveCSS("opacity", "1");
    expect((await more.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  });
});

/** ⋯ → "Sohbeti sil" → "Sil". On desktop ⋯ shows while the pointer is over the row. */
async function deleteChat(page: Page, history: Locator, title: string) {
  await history.getByRole("link", { name: new RegExp(title) }).hover();
  await history.getByRole("button", { name: `"${title}" sohbet seçenekleri` }).click();
  await page.getByRole("menuitem", { name: "Sohbeti sil" }).click();
  await page
    .getByRole("dialog", { name: "Sohbet silinsin mi?" })
    .getByRole("button", { name: "Sil", exact: true })
    .click();
}

/* ── Puhu’nun ayarları ───────────────────────────────────────────────────────────────────────── */

const savedProfile: CoachProfileDto = {
  calibrationStatus: "COMPLETED",
  memoryConsent: "GRANTED",
  supportPreference: null,
  directnessPreference: "BALANCED",
  updatedAt: "2027-01-01T10:00:00.000Z",
};
const studyTime: CoachMemoryFactDto = {
  id: "80000000-0000-4000-8000-000000000001",
  key: "STUDY_TIME",
  value: "MORNING",
  source: "CHAT",
  expiresAt: null,
  createdAt: "2027-01-01T10:00:00.000Z",
  updatedAt: "2027-01-01T10:00:00.000Z",
};
const notSaved = "Tercihlerin şimdi kaydolmadı. Biraz sonra bir daha deneyelim.";

test("Puhu’nun ayarları seçimi hemen kaydeder", async ({ page }) => {
  const api = await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [] });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  // Nothing chosen yet reads as balanced, because that is how the chat treats it.
  await expect(settings.getByRole("tab", { name: "Dengele" })).toHaveAttribute("aria-selected", "true");
  await settings.getByRole("tab", { name: "Aksiyona geçir" }).click();
  await expect(settings.getByRole("tab", { name: "Aksiyona geçir" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => api.profilePatches).toEqual([{ supportPreference: "ACTION" }]);

  const memory = settings.getByRole("switch", { name: "Tercihlerini hatırlayayım mı?" });
  await expect(memory).toHaveAttribute("aria-checked", "true");
  await memory.click();
  await expect(memory).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByText("Yeni bir şey öğrenmem, kayıtlı olanları da cevaplarımda kullanmam.")).toBeVisible();
  await expect.poll(() => api.profilePatches.at(-1)).toEqual({ memoryConsent: "DECLINED" });
});

test("kaydolmayan ayar geri döner", async ({ page }) => {
  await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [], profileSaveFailures: 1 });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Net" }).click();
  await expect(page.getByText(notSaved)).toBeVisible();
  await expect(settings.getByRole("tab", { name: "Dengeli" })).toHaveAttribute("aria-selected", "true");
});

test("hızlı iki seçimde son seçim kalır", async ({ page }) => {
  const api = await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [], profileSaveFailures: 1 });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Önce sakinleştir" }).click();
  await settings.getByRole("tab", { name: "Aksiyona geçir" }).click();
  await expect(page.getByText(notSaved)).toBeVisible();
  await expect.poll(() => api.profilePatches).toEqual([{ supportPreference: "EMOTIONAL" }, { supportPreference: "ACTION" }]);
  await expect(settings.getByRole("tab", { name: "Aksiyona geçir" })).toHaveAttribute("aria-selected", "true");
});

test("art arda iki kayıt da düşerse kayıtlı seçim geri gelir", async ({ page }) => {
  const api = await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [], profileSaveFailures: 2 });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Yumuşak" }).click();
  await settings.getByRole("tab", { name: "Net" }).click();
  await expect.poll(() => api.profilePatches.length).toBe(2);
  await expect(settings.getByRole("tab", { name: "Dengeli" })).toHaveAttribute("aria-selected", "true");
});

test("kayıt sürerken kapatılıp açılan ayarlar son seçimi gösterir", async ({ page }) => {
  const api = await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [], profileSaveDelay: 1_000 });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Yumuşak" }).click();
  await settings.getByRole("tab", { name: "Net" }).click();
  await settings.getByRole("switch").click();
  await settings.getByRole("button", { name: "Kapat" }).click();
  await expect(settings).toHaveCount(0);

  const entry = page.getByRole("button", { name: "Puhu’nun ayarları" });
  if (!(await entry.first().isVisible())) await openHistory(page);
  await entry.filter({ visible: true }).click();
  await expect(settings.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await expect(settings.getByRole("tab", { name: "Net" })).toHaveAttribute("aria-selected", "true");
  // The next choice goes after the ones the first window left behind.
  await settings.getByRole("switch").click();
  await expect.poll(() => api.profilePatches).toEqual([
    { directnessPreference: "GENTLE" },
    { directnessPreference: "DIRECT" },
    { memoryConsent: "DECLINED" },
    { memoryConsent: "GRANTED" },
  ]);
});

test("ayarlar yüklenemezse bilinenler yine görünür", async ({ page }) => {
  const api = await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [studyTime], profileBlocked: true });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  await expect(settings.getByText("Puhu’nun ayarları şimdi yüklenemedi.")).toBeVisible();
  await expect(settings.getByRole("button", { name: /Çalışma zamanı/ })).toContainText("Sabah");
  await expect(settings.getByRole("switch")).toHaveCount(0);
  await expect(settings.getByRole("tablist")).toHaveCount(0);
  api.allowProfile();
  await settings.getByRole("button", { name: "Tekrar dene" }).click();
  await expect(settings.getByRole("switch")).toBeVisible();
  await expect(settings.getByRole("tablist")).toHaveCount(2);
});

test("bir bilgi tek dokunuşla düzelir, unutulur ve hepsi silinir", async ({ page }) => {
  const subject: CoachMemoryFactDto = { ...studyTime, id: "80000000-0000-4000-8000-000000000002", key: "PRIORITY_SUBJECT", value: "Matematik" };
  const reply: CoachMemoryFactDto = { ...studyTime, id: "80000000-0000-4000-8000-000000000003", key: "RESPONSE_PREFERENCE", value: "SHORT" };
  await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [studyTime, subject, reply] });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  const row = settings.getByRole("button", { name: /Çalışma zamanı/ });

  await row.click();
  await settings.getByRole("button", { name: "Akşam" }).click();
  await expect(settings.getByRole("button", { name: "Akşam" })).toHaveAttribute("aria-pressed", "true");
  await row.click();
  await expect(row).toContainText("Akşam");

  const subjectRow = settings.getByRole("button", { name: /Öncelikli ders/ });
  await subjectRow.click();
  await settings.getByRole("textbox", { name: "Öncelikli ders" }).fill("fizik");
  await settings.getByRole("button", { name: "Kaydet" }).click();
  await expect(subjectRow).toContainText("Fizik");

  await subjectRow.click();
  await settings.getByRole("button", { name: "Unut" }).click();
  await expect(subjectRow).toHaveCount(0);

  await settings.getByRole("button", { name: "Tümünü temizle" }).click();
  const question = page.getByRole("dialog", { name: "Bildiklerimin hepsi silinsin mi?" });
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(row).toBeVisible();
  await settings.getByRole("button", { name: "Tümünü temizle" }).click();
  await question.getByRole("button", { name: "Evet, tümünü sil" }).click();
  await expect(settings.getByText("Puhu henüz bir çalışma tercihi kaydetmedi.")).toBeVisible();
});

test("aynı seçimin ilk kaydı düşerse son seçim ekranda kalır", async ({ page }) => {
  await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [], profileSaveFailures: 1, profileSaveDelay: 1_000 });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  for (const name of ["Yumuşak", "Net", "Yumuşak"]) await settings.getByRole("tab", { name }).click();
  await expect(page.getByText(notSaved)).toBeVisible();
  // Read once: the saves behind it would put the right value back a moment later.
  expect(await settings.getByRole("tab", { name: "Yumuşak" }).getAttribute("aria-selected")).toBe("true");
});

test("atlanan tercih kartı geç gelen yanıtla geri açılmaz", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    profile: { ...savedProfile, calibrationStatus: "NOT_STARTED" },
    memories: [],
    profileReadDelay: 2_500,
  });
  await page.goto("/koc/sohbet");
  const card = page.locator("[data-coach-calibration]");
  await expect(card).toBeVisible();
  const settings = await openSettings(page);
  const isRead = (request: Request) => request.method() === "GET" && request.url().endsWith("/v1/coach/profile");
  await expect(settings.getByRole("tab", { name: "Net" })).toBeVisible();
  const asked = page.waitForRequest(isRead);
  await settings.getByRole("tab", { name: "Net" }).click();
  await asked;
  const answered = page.waitForResponse((response) => isRead(response.request()));
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  // On a phone the chat list is still open under the settings.
  if (isPhone(page)) await page.keyboard.press("Escape");
  await card.getByRole("button", { name: "Şimdilik atla" }).click();
  await expect(card).toHaveCount(0);
  await answered;
  await page.waitForTimeout(200);
  await expect(card).toHaveCount(0);
});

test("tercih kartı ayarlardaki seçimi gösterir", async ({ page }) => {
  await mockCoachApi(page, {
    ...premiumChat,
    profile: { ...savedProfile, calibrationStatus: "NOT_STARTED", memoryConsent: "PENDING", directnessPreference: null },
    memories: [],
  });
  await page.goto("/koc/sohbet");
  const card = page.locator("[data-coach-calibration]");
  await card.getByRole("button", { name: "Dengele" }).click();
  const settings = await openSettings(page);
  await settings.getByRole("tab", { name: "Net" }).click();
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Net" })).toHaveAttribute("aria-pressed", "true");
  // A pick that is not saved yet stays.
  await expect(card.getByRole("button", { name: "Dengele" })).toHaveAttribute("aria-pressed", "true");
});

test("ayar penceresi ekrana sığar", async ({ page }) => {
  const phone = isPhone(page);
  const size = phone ? { width: 360, height: 640 } : { width: 1280, height: 600 };
  await page.setViewportSize(size);
  await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [studyTime] });
  await page.goto("/koc/sohbet");
  const settings = await openSettings(page);
  const tabs = settings.getByRole("tablist");
  await expect(tabs).toHaveCount(2);
  await expect
    .poll(async () => {
      const box = (await settings.boundingBox())!;
      return box.y >= 0 && box.y + box.height <= size.height + 1;
    })
    .toBe(true);
  for (const list of await tabs.all()) {
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
  await settings.getByRole("button", { name: "Kapat" }).click();
  await expect(settings).toHaveCount(0);
  const surface = page.getByTestId(phone ? "coach-history-sheet" : "coach-history-rail");
  await expect(surface.getByRole("button", { name: "Puhu’nun ayarları" })).toBeFocused();
});

test("ayar seçenekleri İngilizcede de sığar", async ({ page }) => {
  test.skip(!isPhone(page), "Yalnız dar ekranda sıkışır.");
  await page.setViewportSize({ width: 360, height: 640 });
  await mockCoachApi(page, { ...premiumChat, profile: savedProfile, memories: [] });
  await page.goto("/en/coach/chat");
  await page.getByTestId("coach-history-open").click();
  await page.getByTestId("coach-history-sheet").getByRole("button", { name: "Puhu’s settings" }).click();
  const tabs = page.getByRole("dialog", { name: "Puhu’s settings" }).getByRole("tablist");
  await expect(tabs).toHaveCount(2);
  for (const list of await tabs.all()) {
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});

function makeRecentMessages(): CoachMessageDto[] {
  return Array.from(
    { length: 30 },
    (_, index): CoachMessageDto => ({
      id: `20000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      role: index % 2 === 0 ? "COACH" : "USER",
      content:
        index === 29
          ? "Yakın geçmiş ankrajı " + "uzun içerik ".repeat(8)
          : `Yakın geçmiş ${index} ` + "uzun içerik ".repeat(8),
      sources: [],
      feedback: null,
      createdAt: `2026-07-20T10:${String(29 - index).padStart(2, "0")}:00.000Z`,
    }),
  );
}
interface MockCoachOptions {
  today: TodayPanelResponse;
  access?: CoachAccessDto;
  accessDelayMs?: number;
  conversations?: CoachConversationDto[];
  conversationPages?: Record<number, CoachConversationDto[]>;
  conversationTotal?: number;
  olderConversationFailures?: number;
  deleteFailures?: number;
  profile?: CoachProfileDto;
  profileBlocked?: boolean;
  profileSaveFailures?: number;
  /** Milliseconds one profile save takes. */
  profileSaveDelay?: number;
  /** Milliseconds between reading the profile and answering with it. */
  profileReadDelay?: number;
  memories?: CoachMemoryFactDto[];
  messages?: CoachMessageDto[];
  conversationFailures?: number;
  messageFailures?: number;
  olderMessageFailures?: number;
  messagePages?: Record<number, CoachMessageDto[]>;
  messagePagesByConversation?: Record<
    string,
    Record<number, CoachMessageDto[]>
  >;
  messagePageDelaysMs?: Record<string, Record<number, number>>;
  messageTotal?: number;
  messagesByConversation?: Record<string, CoachMessageDto[]>;
  messageDelaysMs?: Record<string, number>;
  streamError?: boolean;
  /** Answers the stream with this reply and records every request body. */
  streamReply?: string;
}

async function mockCoachApi(page: Page, options: MockCoachOptions) {
  let todayCalls = 0;
  let dailyGreetingCalls = 0;
  let conversationCalls = 0;
  let conversationsBlocked = (options.conversationFailures ?? 0) > 0;
  let messageFailures = options.messageFailures ?? 0;
  let olderMessageFailures = options.olderMessageFailures ?? 0;
  let olderConversationFailures = options.olderConversationFailures ?? 0;
  let deleteFailures = options.deleteFailures ?? 0;
  let profile = options.profile;
  let profileBlocked = options.profileBlocked ?? false;
  let profileSaveFailures = options.profileSaveFailures ?? 0;
  let memories = options.memories;
  const deletedIds = new Set<string>();
  const profilePatches: unknown[] = [];
  const streamBodies: unknown[] = [];

  await page.addInitScript(() => {
    window.localStorage.setItem("mentor.analytics-consent.v1", "rejected");
  });
  await page.route(`${coachApiBase}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname + url.search;
    const method = request.method();

    if (method === "OPTIONS") return json(route, null, 204);
    if (method === "POST" && path === "/v1/auth/refresh") {
      return json(route, { accessToken: "test-token", expiresIn: 3600, user });
    }
    if (method === "GET" && path === "/v1/users/me") return json(route, user);
    if (method === "GET" && path.startsWith("/v1/notifications?")) {
      return json(route, {
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
        unreadCount: 0,
      });
    }
    if (method === "POST" && path === "/v1/notifications/stream-token") {
      return json(route, { token: "test-stream" });
    }
    if (method === "GET" && path.startsWith("/v1/notifications/stream?")) {
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        headers: corsHeaders,
        body: "",
      });
    }
    if (method === "GET" && path.startsWith("/v1/economy/")) {
      return json(route, { code: "ECONOMY_DISABLED", message: "Kapalı" }, 404);
    }
    if (method === "GET" && path === "/v1/coach/access") {
      if (options.accessDelayMs) {
        await new Promise((resolve) =>
          setTimeout(resolve, options.accessDelayMs),
        );
      }
      return json(route, options.access ?? accessNone);
    }
    // The subscription and `/coach/access` answer the same question from two ends, so the mock
    // derives one from the other: a PREMIUM access mode means an entitled subscription.
    if (method === "GET" && path === "/v1/subscription") {
      const premium = (options.access ?? accessNone).mode === "PREMIUM";
      return json(route, {
        subscription: null,
        entitlement: {
          tier: premium ? "PREMIUM" : "FREE",
          isPremium: premium,
          validUntil: null,
          reason: premium ? "ACTIVE" : "NONE",
        },
        features: {},
        discount: null,
      });
    }
    if (method === "GET" && path === "/v1/coaching/today") {
      todayCalls += 1;
      return json(route, options.today);
    }
    if (method === "POST" && path === "/v1/coach/daily-greeting") {
      dailyGreetingCalls += 1;
      return json(route, {
        greeting: "Bugün tek küçük adım yeter.",
        model: "fake",
      });
    }
    if (method === "GET" && path === "/v1/coaching/vision") {
      return json(route, null);
    }
    if (method === "GET" && path === "/v1/coach/memory")
      return json(route, null);
    if (profile && url.pathname === "/v1/coach/profile") {
      if (method === "GET") {
        const read = profile;
        await new Promise((resolve) => setTimeout(resolve, options.profileReadDelay ?? 0));
        return profileBlocked ? unavailable(route, "Ayarlar şu an yüklenemedi.") : json(route, read);
      }
      if (method === "PATCH") {
        profilePatches.push(request.postDataJSON());
        await new Promise((resolve) => setTimeout(resolve, options.profileSaveDelay ?? 300));
        if (profileSaveFailures > 0) {
          profileSaveFailures -= 1;
          return unavailable(route, "Kaydedilemedi.");
        }
        profile = { ...profile, ...request.postDataJSON() } as CoachProfileDto;
        return json(route, profile);
      }
    }
    if (memories && url.pathname.startsWith("/v1/coach/memories")) {
      const id = url.pathname.split("/")[4];
      if (method === "GET") return json(route, { items: memories, total: memories.length, page: 1, pageSize: 20 });
      if (method === "DELETE") {
        memories = id ? memories.filter((fact) => fact.id !== id) : [];
        return json(route, null, 204);
      }
      if (method === "PATCH") {
        // The API stores a subject under its official name.
        const sent = request.postDataJSON() as { value: string };
        const value = sent.value === "fizik" ? "Fizik" : sent.value;
        memories = memories.map((fact) => (fact.id === id ? { ...fact, value } : fact));
        return json(route, memories.find((fact) => fact.id === id));
      }
    }
    if (method === "DELETE" && url.pathname.startsWith("/v1/coach/conversations/")) {
      if (deleteFailures > 0) {
        deleteFailures -= 1;
        return unavailable(route, "Sohbet şu an silinemedi.");
      }
      deletedIds.add(url.pathname.split("/")[4]!);
      return json(route, null, 204);
    }
    if (method === "GET" && url.pathname === "/v1/coach/conversations") {
      const pageNumber = Number(url.searchParams.get("page"));
      conversationCalls += 1;
      if (pageNumber > 1 && olderConversationFailures > 0) {
        olderConversationFailures -= 1;
        return unavailable(route, "Servis yanıt vermiyor.");
      }
      if (conversationsBlocked) {
        return json(
          route,
          {
            code: "SERVICE_UNAVAILABLE",
            message: "Sohbetlerin şu an yüklenemedi.",
          },
          503,
        );
      }
      const pages = options.conversationPages ?? { 1: options.conversations ?? [] };
      const kept = (items: CoachConversationDto[] = []) => items.filter((item) => !deletedIds.has(item.id));
      return json(route, {
        items: kept(pages[pageNumber]),
        total: options.conversationTotal ?? kept(Object.values(pages).flat()).length,
        page: pageNumber,
        pageSize: 20,
      });
    }
    if (
      method === "GET" &&
      url.pathname.startsWith("/v1/coach/conversations/") &&
      url.pathname.endsWith("/messages")
    ) {
      const requestedConversationId = url.pathname.split("/")[4]!;
      const pageNumber = Number(url.searchParams.get("page") ?? "1");
      const delayMs =
        options.messagePageDelaysMs?.[requestedConversationId]?.[pageNumber] ??
        options.messageDelaysMs?.[requestedConversationId] ??
        0;
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (pageNumber === 1 && messageFailures > 0) {
        messageFailures -= 1;
        return json(
          route,
          {
            code: "SERVICE_UNAVAILABLE",
            message: "Sohbet geçmişi şu an yüklenemedi.",
          },
          503,
        );
      }
      if (pageNumber > 1 && olderMessageFailures > 0) {
        olderMessageFailures -= 1;
        return json(
          route,
          {
            code: "SERVICE_UNAVAILABLE",
            message: "Daha eski mesajlar yüklenemedi.",
          },
          503,
        );
      }
      const conversationPages =
        options.messagePagesByConversation?.[requestedConversationId];
      const items =
        conversationPages?.[pageNumber] ??
        options.messagePages?.[pageNumber] ??
        (pageNumber === 1
          ? (options.messagesByConversation?.[requestedConversationId] ??
            options.messages ??
            [])
          : []);
      // Per-conversation suites must report THAT conversation's total: a shared `messageTotal`
      // makes a 1-message chat look paginated, so "load older" never goes away when switching.
      const total = conversationPages
        ? Object.values(conversationPages).reduce(
            (sum, pageItems) => sum + pageItems.length,
            0,
          )
        : (options.messagesByConversation?.[requestedConversationId]?.length ??
          options.messageTotal ??
          Object.values(options.messagePages ?? {}).reduce(
            (sum, pageItems) => sum + pageItems.length,
            options.messages?.length ?? 0,
          ));
      return json(route, {
        items,
        total,
        page: pageNumber,
        pageSize: 30,
      });
    }
    if (
      method === "POST" &&
      path === "/v1/coach/chat/stream" &&
      options.streamError
    ) {
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        headers: corsHeaders,
        body:
          'data: {"delta":"Yarım yanıt"}\n\n' +
          'data: {"error":{"code":"AI_PROVIDER_ERROR"}}\n\n',
      });
    }
    if (
      method === "POST" &&
      path === "/v1/coach/chat/stream" &&
      options.streamReply
    ) {
      streamBodies.push(request.postDataJSON());
      const done = {
        reply: options.streamReply,
        model: "fake",
        conversationId: "30000000-0000-4000-8000-000000000001",
        sources: [],
      };
      return route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        headers: corsHeaders,
        body:
          `data: ${JSON.stringify({ delta: options.streamReply })}\n\n` +
          `data: ${JSON.stringify({ done })}\n\n`,
      });
    }

    return json(
      route,
      { code: "TEST_UNEXPECTED_REQUEST", message: `${method} ${path}` },
      501,
    );
  });

  return {
    get todayCalls() {
      return todayCalls;
    },
    get conversationCalls() {
      return conversationCalls;
    },
    get dailyGreetingCalls() {
      return dailyGreetingCalls;
    },
    streamBodies,
    profilePatches,
    allowConversations() {
      conversationsBlocked = false;
    },
    allowProfile() {
      profileBlocked = false;
    },
  };
}

const corsHeaders = {
  "access-control-allow-origin": process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100",
  "access-control-allow-credentials": "true",
};

function unavailable(route: Route, message: string) {
  return json(route, { code: "SERVICE_UNAVAILABLE", message }, 503);
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders,
    body: body == null ? "" : JSON.stringify(body),
  });
}
