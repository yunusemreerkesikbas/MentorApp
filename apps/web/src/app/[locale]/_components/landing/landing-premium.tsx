import { getTranslations } from "next-intl/server";
import { Chart2Icon } from "@solar-icons/react/bold/chart-2";
import { ChatRoundDotsIcon } from "@solar-icons/react/bold/chat-round-dots";
import { ClipboardCheckIcon } from "@solar-icons/react/bold/clipboard-check";
import { ForbiddenIcon } from "@solar-icons/react/bold/forbidden";
import { NotebookIcon } from "@solar-icons/react/bold/notebook";
import { PlayCircleIcon } from "@solar-icons/react/bold/play-circle";
import { Sun2Icon } from "@solar-icons/react/bold/sun-2";
import { LEDGE } from "@/components/panel/panel-styles";
import { PREMIUM_MASK_PATH } from "@/components/premium/premium-mask";
import { SignupCta } from "@/components/waitlist/signup-cta";
import { landingAvailability } from "./landing-availability";
import { PAGE_FRAME, PAPER_PILL, PAPER_TITLE } from "./landing-paper";
import { PremiumFlightVideo } from "./premium-flight-video";
import { SceneImg } from "./scene-img";
import "./landing-premium.css";

/**
 * "Premium": the night over the city once more, with Premium Puhu flying on the left and what
 * Premium adds on the right. Only while the AI coach and student purchases are both on; an unknown
 * availability reads as off, so the landing never offers a trial nobody can start.
 *
 * The landing uses the paywall's benefit labels and gives the weekly story its own row. The
 * weekly chest is not here: everyone gets it, Premium only turns its Coin into XP. "7 gün" is fixed
 * copy of the plan catalog's default `trial_days`: change them together.
 */
const BENEFITS = [
  { key: "coach", Icon: ChatRoundDotsIcon },
  { key: "daily", Icon: Sun2Icon },
  { key: "plan", Icon: ClipboardCheckIcon },
  { key: "analysis", Icon: Chart2Icon },
  { key: "story", Icon: PlayCircleIcon },
  { key: "notebook", Icon: NotebookIcon },
  { key: "adfree", Icon: ForbiddenIcon },
] as const;

export async function LandingPremium() {
  const [t, availability] = await Promise.all([getTranslations(), landingAvailability()]);
  if (availability?.aiCoach !== true || availability.studentPurchases !== true) return null;

  return (
    <section id="premium" aria-labelledby="landing-premium-title" className="lp-root scroll-mt-24">
      <div aria-hidden="true" className="lp-sky">
        <div className="lp-stars" />
        <SceneImg src="/visuals/landing/city-far.webp" className="lp-city lp-city-far" loading="lazy" />
        <SceneImg src="/visuals/landing/city-mid.webp" className="lp-city lp-city-mid" loading="lazy" />
        <SceneImg src="/visuals/landing/city-front.webp" className="lp-city lp-city-front" loading="lazy" />
      </div>

      <div className={`${PAGE_FRAME} lp-inner`}>
        <div aria-hidden="true" className="lp-art">
          <PremiumFlightVideo />
        </div>

        <div className="lp-copy">
          <p className={`${PAPER_PILL} lp-pill`}>
            <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true" focusable="false">
              <path fill="currentColor" fillRule="evenodd" d={PREMIUM_MASK_PATH} />
            </svg>
            {t("landing.premium.pill")}
          </p>
          <h2 id="landing-premium-title" className={PAPER_TITLE}>
            {t.rich("landing.premium.title", { lit: (chunks) => <span className="lp-lit">{chunks}</span> })}
          </h2>
          <p className="lp-lead">{t("landing.premium.lead")}</p>

          <ul className="lp-benefits">
            {BENEFITS.map(({ key, Icon }) => (
              <li key={key}>
                <Icon size={24} aria-hidden="true" />
                {key === "story" ? t("landing.premium.weekly_story") : t(`paywall.benefit_${key}_title`)}
              </li>
            ))}
          </ul>

          <SignupCta href="/welcome" role="student" className={`${LEDGE} lp-cta max-sm:w-full`}>
            {t("landing.premium.cta")}
          </SignupCta>
          <p className="lp-note">{t("landing.premium.cancel")}</p>
        </div>
      </div>
    </section>
  );
}
