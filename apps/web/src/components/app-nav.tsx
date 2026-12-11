"use client";

import { useAppAvailability } from "@/lib/app-availability";
import { blockedAppFeature } from "@/lib/app-feature-routes";
import { SidebarMinimalisticIcon } from "@solar-icons/react/linear/sidebar-minimalistic";
import { Coins, Gem } from "lucide-react";

import { useLayoutEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import {
  UserRole,
  type AuthUser,
  type EconomyBalance,
} from "@mentor/types";
import { Logo, NotificationBell } from "@mentor/ui";

import { LanguageToggle } from "@/components/language-toggle";
import { AppNavSkeleton } from "@/components/app-nav-skeleton";
import { AppNavIcon } from "@/components/app-nav-icon";
import { PremiumBadge } from "@/components/premium/premium-badge";
import { PremiumIdentityMark } from "@/components/premium/premium-identity-mark";
import {
  ThemeLamp,
  ThemeLampFooter,
  MobileThemeLamp,
} from "@/components/theme-lamp/theme-lamp";
import { DesktopCoachFab } from "@/components/desktop-coach-fab";
import { UserAvatar } from "@/components/user-avatar";
import { Link, usePathname } from "@/i18n/navigation";
import {
  APP_SIDEBAR_COLLAPSED_PX,
  applyAppSidebar,
  hidesMobileAppChrome,
  isBoardEditorPath,
  isDefaultCollapsedSidebarPath,
  isPuhuChatPath,
  parseAppSidebarCookie,
} from "@/lib/app-sidebar";
import { useAuth } from "@/lib/auth-context";
import { isCoach } from "@/lib/coach-surface";
import { useEconomySnapshot } from "@/lib/economy-store";
import { useEconomyEnabled } from "@/lib/use-economy-enabled";
import { greetingKeyForHour } from "@/lib/greeting";
import { isNavActive } from "@/lib/nav-active";
import { useIsPremium } from "@/lib/subscription-context";
import { useAppSidebar } from "@/lib/use-app-sidebar";

/** Chrome micro-motion — DESIGN.md §9 (~150–250ms, ease-out). */
const TAB_EASE = [0.22, 1, 0.36, 1] as const;
/**
 * App navigation (DESIGN.md §6 Tab bar + §8 adaptation):
 *  - mobile: avatar header + floating pill tab, icons only, the role's home raised in the centre
 *    (Koç for a student, Öğrencilerim for a coach); the same active look for every role
 *  - ≥1024px (lg): left sidebar with sentence-case labels; Koç is desktop floating
 *    Puhu FAB (bottom-right), not a sidebar item
 * Public profile is avatar-only on mobile; sidebar keeps Ayarlar + Topluluk.
 */

/**
 * `studentOnly` marks the daily ritual and the study tools — the surfaces `isStudentOnlyPath`
 * bounces a coach away from (APP-090). Rendering them for a coach would be five links that all
 * redirect, which is worse than no link at all.
 *
 * It is set here rather than derived from `isStudentOnlyPath(href)` on purpose: APP-091 made
 * `/plan` role-aware, and keeping the flags explicit keeps that exception visible. The blog left
 * the app nav on 2026-10-28; it is reached from the public landing ("Blog'dan") and its own header.
 */
const NAV_ITEMS = [
  /* Human-coach surface (W8) and, since APP-090, the coach's home. `/students` (TR `/kocluk`) is
     NOT `/coach`, which is the AI companion chat below. First, because it is where a coach's day
     starts; a student never sees it, so their order is untouched.

     No longer `sidebarOnly`: it used to read "a coach does roster work at a desk", but that left a
     coach on a phone with no way into their own surface at all. The role filter below now runs on
     the tab bar too, so this costs a student nothing. */
  {
    href: "/students",
    labelKey: "students",
    icon: "students",
    roles: [UserRole.COACH],
  },
  { href: "/dashboard", labelKey: "home", icon: "home", studentOnly: true },
  { href: "/plan", labelKey: "plan", icon: "plan" },
  {
    href: "/coach",
    labelKey: "coach",
    icon: "coach",
    sidebarExclude: true,
    studentOnly: true,
  },
  {
    href: "/analysis",
    labelKey: "analysis",
    icon: "analysis",
    studentOnly: true,
  },
  /* Sidebar-only for now: the mobile tab pill is full at five, and the notebook's own return
     path is the review notification, not a tab the user hunts for. */
  {
    href: "/notebooks",
    labelKey: "notebook",
    icon: "notebook",
    sidebarOnly: true,
    studentOnly: true,
  },
  /* In the student's tab pill since 2026-10-28, in the slot the blog left (Koç stays in the middle). */
  { href: "/community", labelKey: "community", icon: "community" },
  /* The coach's public profile: the fifth tab of their pill, so Öğrencilerim stays in the middle. */
  {
    href: "/students/profile",
    labelKey: "coach_profile",
    icon: "coachProfile",
    roles: [UserRole.COACH],
  },
  {
    href: "/settings",
    labelKey: "settings",
    icon: "settings",
    sidebarOnly: true,
  },
] as const;

type NavItem = (typeof NAV_ITEMS)[number];


const SIDEBAR_ITEMS = NAV_ITEMS.filter(
  (i) => !("sidebarExclude" in i && i.sidebarExclude),
);

/**
 * The mobile tab pill, per role.
 *
 * `sidebarOnly` is a STUDENT-side decision: their pill is full at five, so Topluluk and Ayarlar
 * were pushed to the sidebar to make room for the daily ritual. Applied to a coach it took away
 * two of the few surfaces they have — a coach on a phone could reach neither their own settings
 * nor the forum, which roadmap §5 makes their showcase.
 *
 * So a coach's pill mirrors their sidebar instead. That is also exactly five items, because
 * `visibleTo` drops every `studentOnly` entry before this list is rendered. The desktop sidebar
 * is untouched in both roles — `sidebarOnly` items already render there.
 *
 * Both pills share one silhouette: the role's home sits raised in the centre (`ELEVATED_HREFS`),
 * Koç for a student and Öğrencilerim for a coach, so the coach's home moves to the middle here.
 */
function tabItemsFor(roles: readonly string[] | undefined): readonly NavItem[] {
  if (!isCoach({ roles: roles ?? [] })) {
    return visibleTo(
      NAV_ITEMS.filter((i) => !("sidebarOnly" in i && i.sidebarOnly)),
      roles,
    );
  }
  const items = visibleTo(SIDEBAR_ITEMS, roles);
  const home = items.filter((item) => item.href === "/students");
  const rest = items.filter((item) => item.href !== "/students");
  const middle = Math.floor(rest.length / 2);
  return [...rest.slice(0, middle), ...home, ...rest.slice(middle)];
}

/** The raised centre of the tab pill: each role sees exactly one of these. */
const ELEVATED_HREFS: readonly string[] = ["/coach", "/students"];

/**
 * An item with no `roles` is open to everyone; otherwise the user must hold one of them. A
 * `studentOnly` item is hidden from a coach, whom the `(app)` guard would redirect anyway.
 * This is presentation only — every gated surface re-checks server-side.
 *
 * Applied to BOTH lists since APP-090. It used to run only on the sidebar, so the mobile tab bar
 * rendered its five items raw: a coach saw `/panel`, `/plan`, `/koc` and `/analiz` as live tabs
 * and no way to reach `/kocluk`.
 */
function visibleTo(
  items: readonly (typeof NAV_ITEMS)[number][],
  roles: readonly string[] | undefined,
) {
  const coach = isCoach({ roles: roles ?? [] });
  return items.filter((item) => {
    if ("studentOnly" in item && item.studentOnly && coach) return false;
    return (
      !("roles" in item) ||
      item.roles.some((role) => (roles ?? []).includes(role))
    );
  });
}

const sidebarIconBtn =
  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-card)] text-[var(--color-main)] transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--color-surface)_60%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none";

export function AppNav() {
  const { status } = useAuth();
  return status === "loading" ? <AppNavSkeleton /> : <AppNavContent />;
}

function AppNavContent() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const ui = useTranslations("common");
  const { user } = useAuth();
  const availability = useAppAvailability();
  const snapshot = useEconomySnapshot();
  const economyEnabled = useEconomyEnabled();
  // No coin/XP pills for a coach (2026-10-15): every coin sink is a student surface, and the XP a
  // coach earns in the forum already shows on their community profile and the leaderboard.
  const balance = economyEnabled && !isCoach(user) ? snapshot.balance : null;
  // Shared read (see `subscription-context`): the nav used to fetch `/v1/subscription` on its own,
  // which was one of the three calls the same page made for the same answer.
  const premium = useIsPremium();

  const hideMobileChrome = hidesMobileAppChrome(pathname);

  return (
    <>
      <DesktopSidebar
        balance={balance}
        pathname={pathname}
        premium={premium}
        user={user}
      />

      {hideMobileChrome ? null : (
        // The chrome is named so a page slide (the coach screens, `coach-theme.css`) passes under it.
        <header data-app-chrome
          className="fixed inset-x-0 top-0 z-20 flex h-16 items-center gap-3 overflow-visible border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-surface)_90%,transparent)] px-4 backdrop-blur transition-colors duration-200 motion-reduce:transition-none lg:hidden"
          style={{ viewTransitionName: "app-topbar" }}
        >
          {user ? (
            <MobileIdentity premium={premium} user={user} />
          ) : (
            <Link
              href="/dashboard"
              className="text-xl"
              style={{ color: "var(--color-main)" }}
            >
              <Logo />
            </Link>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <EconomyPills balance={balance} />
            <MobileThemeLamp />
            <NotificationBell
              label={ui("notifications_label")}
              unreadLabel={ui("notifications_unread_label")}
            />
          </div>
        </header>
      )}

      {hideMobileChrome ? null : (
        <nav data-app-chrome
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 lg:hidden"
          style={{ viewTransitionName: "app-tabbar" }}
          aria-label={t("aria_label")}
        >
          <MobileTabBar pathname={pathname} user={user} />
        </nav>
      )}

      {/* The AI companion FAB. Hidden from a coach (APP-090): it opens `/coach`, which the `(app)`
          guard bounces them out of, so for them it is a button that goes nowhere. */}
      {availability?.aiCoach && !pathname.startsWith("/coach") && !hideMobileChrome && !isCoach(user) ? (
        <DesktopCoachFab />
      ) : null}
    </>
  );
}

function DesktopSidebar({
  balance,
  pathname,
  premium,
  user,
}: {
  balance: EconomyBalance | null;
  pathname: string;
  premium: boolean;
  user: AuthUser | null;
}) {
  const t = useTranslations("nav");
  const forceCollapsed = isBoardEditorPath(pathname);
  const availability = useAppAvailability();
  const sidebarItems = visibleTo(SIDEBAR_ITEMS, user?.roles).filter(item => !blockedAppFeature(item.href, user, availability));
  const startsCollapsed = isDefaultCollapsedSidebarPath(pathname);
  const { open: storedOpen, setOpen } = useAppSidebar();
  const [sessionOverride, setSessionOverride] = useState<{
    startsCollapsed: boolean;
    open: boolean;
  } | null>(null);
  const sessionOpen =
    sessionOverride?.startsCollapsed === startsCollapsed
      ? sessionOverride.open
      : null;
  const open = forceCollapsed
    ? false
    : sessionOpen !== null
      ? sessionOpen
      : startsCollapsed
        ? false
        : storedOpen;

  useLayoutEffect(() => {
    if (!startsCollapsed) return;
    applyAppSidebar(false);
    return () => applyAppSidebar(parseAppSidebarCookie(document.cookie));
  }, [startsCollapsed]);

  function handleSetOpen(next: boolean) {
    setSessionOverride({ startsCollapsed, open: next });
    setOpen(next);
  }

  return (
    <aside data-app-chrome
      className="mentor-app-sidebar fixed inset-y-0 left-0 z-20 hidden overflow-visible flex-col border-r border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-surface)_50%,transparent)] backdrop-blur transition-colors duration-200 motion-reduce:transition-none lg:flex"
      style={{ boxShadow: "var(--shadow-card)", viewTransitionName: "app-sidebar" }}
      aria-label={t("aria_label")}
      data-testid="app-sidebar"
    >
      <div
        className="mentor-app-sidebar-collapsed absolute inset-y-0 left-0 z-[1] flex flex-col items-center gap-1 px-1 pt-3"
        style={{ width: APP_SIDEBAR_COLLAPSED_PX }}
        aria-hidden={open}
        inert={open}
        data-testid="app-sidebar-collapsed"
      >
        {forceCollapsed ? null : (
          <button
            type="button"
            onClick={() => handleSetOpen(true)}
            className={sidebarIconBtn}
            aria-expanded={open}
            aria-label={t("sidebar_expand")}
            data-testid="app-sidebar-expand"
          >
            <SidebarMinimalisticIcon size={20} strokeWidth={1.75} aria-hidden focusable="false" />
          </button>
        )}
        <div className="flex flex-col items-center gap-1">
          {sidebarItems.map((item) => (
            <CollapsedNavLink
              key={item.href}
              item={item}
              label={t(item.labelKey)}
              active={isNavActive(pathname, item.href)}
            />
          ))}
        </div>
        <div
          className="mt-auto flex justify-center border-t"
          style={{
            borderColor:
              "color-mix(in srgb, var(--color-secondary) 24%, transparent)",
          }}
        >
          <ThemeLamp variant="rail" />
        </div>
      </div>

      <div
        className="mentor-app-sidebar-expanded absolute inset-0 flex flex-col gap-1 overflow-visible p-5"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link
            href={isCoach(user) ? "/students" : "/dashboard"}
            className="inline-flex min-h-11 items-center text-2xl transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 motion-reduce:transition-none"
            style={{ color: "var(--color-main)" }}
          >
            <Logo />
          </Link>
          <button
            type="button"
            onClick={() => handleSetOpen(false)}
            className={sidebarIconBtn}
            aria-expanded={open}
            aria-label={t("sidebar_collapse")}
            data-testid="app-sidebar-collapse"
          >
            <SidebarMinimalisticIcon size={20} strokeWidth={1.75} aria-hidden focusable="false" />
          </button>
        </div>

        {user ? (
          <SidebarIdentity balance={balance} premium={premium} user={user} />
        ) : null}

        <div className="mt-2 flex flex-col gap-1">
          {sidebarItems.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              label={t(item.labelKey)}
              active={isNavActive(pathname, item.href)}
            />
          ))}
        </div>

        <ThemeLampFooter>
          <LanguageToggle />
        </ThemeLampFooter>
      </div>
    </aside>
  );
}

function MobileTabBar({
  pathname,
  user,
}: {
  pathname: string;
  user: AuthUser | null;
}) {
  const t = useTranslations("nav");
  const availability = useAppAvailability();
  const reduceMotion = useReducedMotion();
  const tabTransition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.8 };

  return (
    <motion.div
      className="flex h-[60px] items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 shadow-[var(--shadow-card)]"
      initial={reduceMotion ? false : { y: 12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={
        reduceMotion ? { duration: 0 } : { duration: 0.28, ease: TAB_EASE }
      }
    >
      {tabItemsFor(user?.roles).filter(item => !blockedAppFeature(item.href, user, availability)).map((item) => (
        <MobileTabLink
          key={item.href}
          item={item}
          label={t(item.labelKey)}
          active={isNavActive(pathname, item.href)}
          reduceMotion={Boolean(reduceMotion)}
          transition={tabTransition}
        />
      ))}
    </motion.div>
  );
}

function MobileTabLink({
  item,
  label,
  active,
  reduceMotion,
  transition,
}: {
  item: NavItem;
  label: string;
  active: boolean;
  reduceMotion: boolean;
  transition:
    | { duration: number }
    | { type: "spring"; stiffness: number; damping: number; mass: number };
}) {
  const elevated = ELEVATED_HREFS.includes(item.href);
  const Icon = item.icon;
  const tap = reduceMotion ? undefined : { scale: 0.94 };

  if (elevated) {
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        data-elevated="true"
        className="relative flex h-full min-w-0 flex-1 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus-ring)]"
      >
        <motion.span
          className="absolute -top-3 grid size-11 place-items-center rounded-full shadow-[var(--shadow-card)]"
          animate={{
            backgroundColor: active ? "var(--play-selected)" : "var(--color-bg)",
            color: active ? "var(--play-selected-ink)" : "var(--color-main)",
          }}
          whileHover={reduceMotion ? undefined : { scale: 1.05 }}
          whileTap={tap}
          transition={
            reduceMotion ? { duration: 0 } : { duration: 0.2, ease: TAB_EASE }
          }
        >
          <AppNavIcon icon={Icon} active={active} size={20} />
        </motion.span>
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className="relative flex h-full min-w-0 flex-1 items-center justify-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus-ring)]"
    >
      <motion.span
        className="relative grid size-11 place-items-center"
        animate={{
          color: active ? "var(--play-selected-ink)" : "var(--color-secondary)",
        }}
        whileHover={
          reduceMotion || active ? undefined : { color: "var(--color-main)" }
        }
        whileTap={tap}
        transition={
          reduceMotion ? { duration: 0 } : { duration: 0.18, ease: TAB_EASE }
        }
      >
        {active ? (
          <motion.span
            layoutId="mobile-tab-active-circle"
            className="absolute inset-0 rounded-full bg-[var(--play-selected)]"
            transition={transition}
            aria-hidden
          />
        ) : null}
        <span className="relative">
          <AppNavIcon icon={Icon} active={active} />
        </span>
      </motion.span>
    </Link>
  );
}

function MobileIdentity({
  premium,
  user,
}: {
  premium: boolean;
  user: AuthUser;
}) {
  const t = useTranslations("nav");
  const greeting = t(greetingKeyForHour());

  return (
    <>
      <AvatarLink user={user} />
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-base font-bold leading-tight text-[var(--color-main)]"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {greeting}
        </p>
        {/* No hero mask for a coach: their plan reads as "KOÇ PRO" in the sidebar, not as a student's
            Premium. The top bar has no room for the badge row, so it carries neither. */}
        <IdentityName
          name={user.displayName}
          premium={premium && !isCoach(user)}
        />
      </div>
    </>
  );
}

function SidebarIdentity({
  balance,
  premium,
  user,
}: {
  balance: EconomyBalance | null;
  premium: boolean;
  user: AuthUser;
}) {
  const ui = useTranslations("common");
  const coach = isCoach(user);

  // ponytail: no card chrome — identity sits flush in the sidebar rail.
  // No greeting here (2026-09-21): "Günaydın" belongs to the panel page, and the sidebar is on
  // every screen — both at once read as the same line twice.
  return (
    <div className="mb-5">
      <div className="flex items-start justify-between gap-3">
        <AvatarLink size="lg" user={user} />
        <NotificationBell
          label={ui("notifications_label")}
          unreadLabel={ui("notifications_unread_label")}
        />
      </div>
      <div className="mt-3 min-w-0">
        <IdentityName
          name={user.displayName}
          premium={premium && !coach}
          primary
        />
        {coach ? <CoachIdentity pro={premium} /> : null}
      </div>
      {balance ? (
        <div className="mt-3">
          <EconomyPills balance={balance} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * A coach's standing under their name (DESIGN.md §2.5): "Koç" in the coach's ink, and their plan
 * in the premium clasp's gold. No hero mask for a coach: the clasp already says they subscribe.
 */
function CoachIdentity({ pro }: { pro: boolean }) {
  const t = useTranslations("nav");

  return (
    <p className="mt-2 flex flex-wrap gap-1.5">
      <span className="inline-flex h-[22px] shrink-0 items-center rounded-full bg-[var(--coach-accent)] px-2 text-micro font-black tracking-[0.04em] text-[var(--color-bg)]">
        {t("coach_role")}
      </span>
      {pro ? <PremiumBadge label={t("coach_pro_badge")} /> : null}
    </p>
  );
}

function IdentityName({
  className = "",
  name,
  premium,
  primary = false,
}: {
  className?: string;
  name: string;
  premium: boolean;
  /** The sidebar has no greeting line above the name, so the name is the heading there. */
  primary?: boolean;
}) {
  return (
    <p className={`flex min-w-0 items-center gap-1.5 ${className}`.trim()}>
      <span
        className={
          primary
            ? "min-w-0 truncate text-lg font-extrabold leading-snug text-[var(--color-main)]"
            : "min-w-0 truncate text-sm leading-snug text-[var(--color-secondary)]"
        }
      >
        {name}
      </span>
      {premium ? <PremiumIdentityMark size={primary ? 20 : 16} /> : null}
    </p>
  );
}

function AvatarLink({
  size = "md",
  user,
}: {
  size?: "md" | "lg";
  user: AuthUser;
}) {
  const t = useTranslations("nav");
  const avatarSize = size === "lg" ? 56 : 44;

  return (
    <Link
      href={
        user.username
          ? {
              pathname: "/community/member/[username]" as const,
              params: { username: user.username },
            }
          : "/settings"
      }
      aria-label={t("profile_link")}
      // Where a celebrated achievement flies home to (achievement scene, DESIGN.md §9.1).
      data-achievement-home=""
      className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]"
    >
      <UserAvatar
        name={user.displayName}
        size={avatarSize}
        src={user.avatarUrl}
      />
    </Link>
  );
}

function EconomyPills({ balance }: { balance: EconomyBalance | null }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  if (!balance) return null;

  return (
    <div
      className="flex items-center gap-1.5"
      aria-label={t("earned_rights_label")}
    >
      {!isPuhuChatPath(pathname) && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--color-progress-track)_40%,var(--color-surface))] px-2 py-1 text-[11px] font-bold tabular-nums text-[var(--color-main)]">
          <Coins className="size-3.5 text-[var(--color-progress)]" aria-hidden />
          {formatCompact(balance.coinConfirmed)}
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--color-star)_30%,var(--color-surface))] px-2 py-1 text-[11px] font-bold tabular-nums text-[var(--color-main)]">
        {/* Raw star is ~1.5:1 on its own well; mixed toward ink it measures ~3.2:1 and follows the
            theme, which the two hardcoded ambers it replaces did not. */}
        <Gem
          className="size-3.5 text-[color-mix(in_srgb,var(--color-star)_60%,var(--color-main))]"
          aria-hidden
        />
        {formatCompact(balance.xp)}
      </span>
    </div>
  );
}

/**
 * The active item, the same for every role: whose tool this is is said by the "Koç" badge under
 * the name, not by the navigation's colour (DESIGN.md §6 Tab bar).
 */
const ACTIVE_NAV_TONE = {
  className: "bg-[var(--play-selected)]",
  color: "var(--color-main)",
};

function NavLink({
  item,
  label,
  active,
}: {
  item: (typeof SIDEBAR_ITEMS)[number];
  label: string;
  active: boolean;
}) {
  const Icon = item.icon;
  const tone = ACTIVE_NAV_TONE;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-[var(--radius-card)] px-3 py-2 text-base transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 motion-reduce:transition-none ${
        active
          ? tone.className
          : "hover:bg-[color-mix(in_srgb,var(--color-surface)_60%,transparent)]"
      }`}
      style={{
        color: active ? tone.color : "var(--color-secondary)",
        fontFamily: "var(--font-body)",
        fontWeight: active ? 700 : 400,
      }}
    >
      <AppNavIcon icon={Icon} active={active} />
      {label}
    </Link>
  );
}

function CollapsedNavLink({
  item,
  label,
  active,
}: {
  item: (typeof SIDEBAR_ITEMS)[number];
  label: string;
  active: boolean;
}) {
  const Icon = item.icon;
  const tone = ACTIVE_NAV_TONE;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={`group relative flex size-11 cursor-pointer items-center justify-center rounded-[var(--radius-card)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none ${
        active
          ? tone.className
          : "hover:bg-[color-mix(in_srgb,var(--color-surface)_60%,transparent)]"
      }`}
      style={{
        color: active ? tone.color : "var(--color-secondary)",
      }}
    >
      <AppNavIcon icon={Icon} active={active} />
      <span
        aria-hidden
        className="pointer-events-none absolute left-full top-1/2 z-30 ml-2 -translate-y-1/2 whitespace-nowrap rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm font-semibold text-[var(--color-main)] opacity-0 shadow-[var(--shadow-card)] transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
      >
        {label}
      </span>
    </Link>
  );
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 1,
    notation: "compact",
  }).format(value);
}
