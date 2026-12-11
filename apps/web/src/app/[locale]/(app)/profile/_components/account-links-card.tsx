"use client";
import { AltArrowRightIcon as ChevronRight } from "@solar-icons/react/linear/alt-arrow-right";

import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactElement, type Ref } from "react";
import { EXAM_CATALOG, EXAM_TYPES, type AuthUser, type ExamType, type ExamVariant } from "@mentor/types";
import {
  ApiClientError,
  http,
  usersControllerUpdateMe,
} from "@mentor/api-client";
import { Card } from "@mentor/ui";
import { useAuth } from "@/lib/auth-context";
import { useAppAvailability } from "@/lib/app-availability";
import { fetchCoachSignupOpen } from "@/lib/coach-signup";
import { isCoach } from "@/lib/coach-surface";
import { useMentorBottomSheet } from "@/lib/mentor-bottom-sheet";
import { useMentorDialog } from "@/lib/mentor-dialog";
import { FormError } from "@/components/form";
import { useMentorToast } from "@/lib/mentor-toast";
import { ACCOUNT_DELETION_SECTION, isReauthenticationRequired } from "@/lib/account-security";
import { useAccountSecurity } from "@/lib/use-account-security";
import { BlockedUsersList } from "./blocked-users-list";

export function ListRow({
  buttonRef,
  children,
  description,
  externalHref,
  href,
  icon,
  onClick,
  showChevron = true,
  trailing,
  danger = false,
}: {
  buttonRef?: Ref<HTMLButtonElement>;
  children: string;
  danger?: boolean;
  description?: number | string;
  externalHref?: string;
  href?: ComponentProps<typeof Link>["href"];
  icon?: ReactElement;
  onClick?: () => void;
  showChevron?: boolean;
  trailing?: ReactElement;
}) {
  // Compact list item (44px min touch target, reduced padding matching reference design).
  // A read-only row (no href, no onClick) gets no hover: lighting it up promises a press.
  const interactive = Boolean(href || externalHref || onClick);
  const className = `group flex min-h-11 w-full min-w-0 items-center justify-between gap-3 rounded-[calc(var(--radius-card)-2px)] px-3 py-1.5 text-left${interactive ? " transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--color-main)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] motion-reduce:transition-none" : ""}`;
  const style = { color: danger ? "var(--color-danger)" : "var(--color-main)" };
  const label = (
    <span className="flex min-w-0 items-center gap-3">
      {icon ? (
        <span
          className="flex size-7 shrink-0 items-center justify-center transition-colors"
          style={{
            color: danger ? "var(--color-danger)" : "var(--color-secondary)",
          }}
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0">
        <span
          className="block truncate text-md font-medium leading-5"
          style={{
            color: danger ? "var(--color-danger)" : "var(--color-main)",
            fontFamily: "var(--font-body)",
          }}
        >
          {children}
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-xs text-[var(--color-secondary)]">
            {description}
          </span>
        ) : null}
      </span>
    </span>
  );
  const end =
    trailing ??
    (showChevron ? (
      <ChevronRight
        className="shrink-0 text-[var(--color-secondary)]/60 transition-colors group-hover:text-[var(--color-secondary)]"
        size={16}
        strokeWidth={1.75}
        aria-hidden
      />
    ) : null);

  if (href) {
    return (
      <Link href={href} className={className} style={style}>
        {label}
        {end}
      </Link>
    );
  }

  if (externalHref) {
    return (
      <a
        href={externalHref}
        target="_blank"
        rel="noreferrer"
        className={className}
        style={style}
      >
        {label}
        {end}
      </a>
    );
  }

  if (!onClick) {
    return (
      <div className={className} style={style}>
        {label}
        {end}
      </div>
    );
  }

  return (
    <button ref={buttonRef} type="button" onClick={onClick} className={className} style={style}>
      {label}
      {end}
    </button>
  );
}

/** Nuton list-item rows (335×56) — account shortcuts. */
export function AccountLinksCard({
  onSaved,
  user,
  focusAccountDeletion = false,
}: {
  onSaved: (user: AuthUser) => void;
  user: AuthUser;
  focusAccountDeletion?: boolean;
}) {
  const t = useTranslations("profile");
  const tAccount = useTranslations("profile.account");
  const tBlocks = useTranslations("profile.blocked_users");
  const tExam = useTranslations("profile.exam_settings");
  const tMentorship = useTranslations("mentorship");
  const locale = useLocale();
  const { logout } = useAuth();
  const availability = useAppAvailability();
  const signInAgain = useAccountSecurity();
  const router = useRouter();
  const { actionSheet, show } = useMentorBottomSheet();
  const toast = useMentorToast();
  const { confirm } = useMentorDialog();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deletionButton = useRef<HTMLButtonElement>(null);
  const [coachSignupOpen, setCoachSignupOpen] = useState(false);

  useEffect(() => {
    if (focusAccountDeletion) deletionButton.current?.focus();
  }, [focusAccountDeletion]);

  useEffect(() => {
    let active = true;
    void fetchCoachSignupOpen().then((open) => {
      if (active) setCoachSignupOpen(open);
    });
    return () => {
      active = false;
    };
  }, []);

  const joined = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(user.createdAt));
  // Shown on the row so the level is visible without opening the sheet — it decides which exam
  // date is counted down to, which is too consequential to keep hidden.
  const examSummary = user.examType
    ? user.examVariant
      ? `${user.examType} · ${tExam(`variant.${user.examVariant}`)}`
      : user.examType
    : undefined;

  async function openExamSheet() {
    const result = await actionSheet({
      title: tExam("title"),
      actions: EXAM_TYPES.map((exam) => ({
        id: exam,
        label: exam,
        icon: user.examType === exam ? "check-circle" : undefined,
        showChevron: false,
      })),
    });
    if (result === "cancel") return;
    const examType = result as ExamType;

    // KPSS needs a second answer before anything is saved: its three guides have different exam
    // dates, so writing the family alone would leave the countdown on whichever row is `isCurrent`.
    let examVariant: ExamVariant | null = null;
    const variantOptions: readonly ExamVariant[] = EXAM_CATALOG[examType].variants;
    if (variantOptions.length > 0) {
      const level = await actionSheet({
        title: tExam(isCoach(user) ? "variant_label_coach" : "variant_label"),
        actions: variantOptions.map((value) => ({
          id: value,
          label: tExam(`variant.${value}`),
          icon: user.examVariant === value ? "check-circle" : undefined,
          showChevron: false,
        })),
      });
      if (level === "cancel") return;
      examVariant = level as ExamVariant;
    }

    if (examType === user.examType && examVariant === user.examVariant) return;

    try {
      const updated = (await usersControllerUpdateMe({
        examType,
        examVariant,
      })) as unknown as AuthUser;
      onSaved(updated);
      toast.success({
        title: tExam("saved_toast_title"),
        message: tExam("saved_toast_message"),
        duration: 3000,
      });
    } catch (err) {
      toast.error({
        title: tExam("save_error"),
        message:
          err instanceof ApiClientError
            ? err.body.message
            : tExam("save_error"),
        duration: 3000,
      });
    }
  }

  async function deleteAccount() {
    if (deleting) return;

    const confirmed = await confirm({
      title: t("delete_account.title"),
      message: t("delete_account.description"),
      confirmLabel: t("delete_account.confirm_cta"),
      cancelLabel: t("delete_account.cancel"),
      destructive: true,
    });
    if (!confirmed) return;

    setDeleteError(null);
    setDeleting(true);
    try {
      await http<void>("/v1/account", { method: "DELETE" });
      // The account is already gone, so a failed server logout leaves no live session
      // to worry about; the local session is cleared regardless. Don't block navigation.
      await logout().catch(() => undefined);
      router.replace("/");
    } catch (err) {
      if (isReauthenticationRequired(err)) {
        await signInAgain("reauth", focusAccountDeletion ? `/settings?section=${ACCOUNT_DELETION_SECTION}` : undefined);
        return;
      }
      setDeleteError(
        err instanceof ApiClientError
          ? err.body.message
          : err instanceof Error
            ? err.message
            : String(err),
      );
      setDeleting(false);
    }
  }

  return (
    <Card solid className="p-2 sm:p-2.5">
      <div className="px-2 pt-1 pb-1.5">
        <h2
          className="text-xs font-semibold uppercase tracking-wider text-[var(--color-secondary)]"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          {tAccount("title")}
        </h2>
      </div>
      <div className="flex flex-col gap-0.5">
        <ListRow
          description={examSummary}
          onClick={() => void openExamSheet()}
        >
          {/* A coach's examType is "the exam you coach" (APP-089): their /students countdown and
              community feed read it, so the row stays and only the wording changes. */}
          {t(isCoach(user) ? "exam_label_coach" : "exam_label")}
        </ListRow>
        <ListRow
          description={joined}
          showChevron={false}
        >
          {t("member_since")}
        </ListRow>
        <ListRow
          href="/subscription"
        >
          {tAccount("subscription")}
        </ListRow>
        <ListRow onClick={() => show({ title: tBlocks("title"), layout: "filter", children: <BlockedUsersList /> })}>
          {tBlocks("title")}
        </ListRow>
        {/* The only way into the mentorship flow. /my-coach answers both states on its own: no
            coach yet -> the invite-code screen, linked -> the data-scope contract. A student
            handed a code looks under "Koçum", so the row carries no separate hint. Hidden for a
            coach: /my-coach is student-only (`isStudentOnlyPath`) and would bounce them home. */}
        {availability?.humanCoaching && !isCoach(user) && (
          <ListRow href="/my-coach">
            {tMentorship("my_coach_title")}
          </ListRow>
        )}
        {/* The other direction: becoming one. Follows `mentorship.applications.open`, so the
            feature disappears with its flag; hidden for somebody who already coaches. A suspended
            coach can still open the screen by URL to read the admin's reason. The hint is for the
            student who is only curious: the switch closes their own screens. */}
        {availability?.coachRegistration && coachSignupOpen && !isCoach(user) && (
          <ListRow
            href="/coach-application"
            description={tMentorship("become_row_hint")}
          >
            {tMentorship("application_title")}
          </ListRow>
        )}
        <ListRow
          onClick={() => {
            void logout().catch(() => {
              toast.error({ title: tAccount("logout_error"), duration: 3000 });
            });
          }}
          showChevron={false}
        >
          {tAccount("logout")}
        </ListRow>
        <ListRow
          danger
          buttonRef={deletionButton}
          onClick={() => void deleteAccount()}
          showChevron={false}
        >
          {deleting ? t("delete_account.deleting") : t("delete_account.cta")}
        </ListRow>
      </div>
      {deleteError ? (
        <div className="mt-2 px-1">
          <FormError message={deleteError} />
        </div>
      ) : null}
    </Card>
  );
}
