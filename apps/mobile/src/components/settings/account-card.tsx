import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ApiClientError, http, usersControllerUpdateMe } from "@mentor/api-client";
import { isCoach } from "@mentor/core";
import { EXAM_CATALOG, EXAM_TYPES, type AuthUser, type ExamType, type ExamVariant } from "@mentor/types";
import { haptics } from "../../lib/haptics.js";
import { setAuthNotice } from "../../lib/auth-notice.js";
import { errorText } from "../../lib/plan-view.js";
import { useSubscriptionView } from "../../lib/premium.js";
import { forgetCachedPushToken } from "../../lib/push-notifications.js";
import { openStoreSubscriptions } from "../../lib/store-purchases.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useAppAvailability } from "../../providers/availability-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { useBlocksCopy } from "../community/moderation-sheets.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button } from "../ui/index.js";
import { SettingsOptionsSheet } from "./settings-options-sheet.js";
import { SettingsCard, SettingsRow } from "./settings-row.js";

/**
 * The web's `AccountLinksCard`: exam, joined, Koçum, Koç ol, sign out, delete. The subscription row
 * stays off on mobile (no Premium sales in the app).
 */
export function AccountCard({ user }: { user: AuthUser }) {
  const t = useTranslations("settings");
  const tProfile = useTranslations("profile");
  const tOnboarding = useTranslations("onboarding");
  const tBlocks = useBlocksCopy();
  const router = useRouter();
  const toast = useToast();
  const { locale } = useLocale();
  const { space } = useThemeTokens();
  const { logout, setUserFromServer } = useAuth();
  const { availability } = useAppAvailability();
  const coach = isCoach(user);
  const [examSheet, setExamSheet] = useState<"type" | ExamType | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const subscriptionStore = useSubscriptionView()?.subscription?.store;
  const [deleting, setDeleting] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const signupOpen = useQuery({
    queryKey: ["coach-signup", "status"],
    queryFn: async () => ((await http<{ open?: boolean }>("/v1/auth/coach-signup/status")) as { open?: boolean }).open === true,
    enabled: Boolean(availability?.coachRegistration) && !coach,
  }).data === true;

  const variantLabel = (variant: ExamVariant) => tOnboarding(`kpss_variant_${variant}`);
  const examSummary = user.examType
    ? user.examVariant ? `${user.examType} · ${variantLabel(user.examVariant)}` : user.examType
    : undefined;
  const joined = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(user.createdAt));

  async function saveExam(examType: ExamType, examVariant: ExamVariant | null) {
    if (savingExam) return;
    setSavingExam(true);
    try {
      setUserFromServer((await usersControllerUpdateMe({ examType, examVariant })) as unknown as AuthUser);
      haptics.success();
      toast.show(t("exam_saved_toast"));
    } catch (err) {
      haptics.error();
      toast.show(err instanceof ApiClientError ? err.body.message : t("exam_save_error"));
    } finally {
      setSavingExam(false);
    }
  }

  // Store rule (Play + App Store): in-app account deletion. The server revokes every session.
  async function deleteAccount() {
    setDeleteOpen(false);
    setDeleting(true);
    try {
      await http<void>("/v1/account", { method: "DELETE" });
    } catch (error) {
      setDeleting(false);
      if (error instanceof ApiClientError && error.status === 403 && error.body.code === "AUTH_REAUTHENTICATION_REQUIRED") {
        setAuthNotice({ reason: "reauth", message: error.message });
        await logout().catch(() => undefined);
        router.replace("/(auth)/login" as never);
        return;
      }
      toast.show(errorText(error, t("delete_account_error")));
      return;
    }
    // Without the cached token, logout skips the push-token DELETE that would 401 on the revoked session.
    await forgetCachedPushToken();
    await logout().catch(() => undefined);
    router.replace("/(auth)/welcome" as never);
  }

  return (
    <SettingsCard title={t("account_section")}>
      {!coach ? <SettingsRow label={tProfile("title")} onPress={() => router.push("/(app)/profile" as never)} /> : null}
      <SettingsRow label={t(coach ? "exam_row_coach" : "exam_row")} description={examSummary} onPress={savingExam ? undefined : () => setExamSheet("type")} />
      <SettingsRow label={t("member_since")} description={joined} />
      {availability?.humanCoaching && !coach ? (
        <SettingsRow label={t("my_coach")} onPress={() => router.push("/(app)/my-coach" as never)} />
      ) : null}
      {availability?.coachRegistration && signupOpen && !coach ? (
        <SettingsRow label={t("become_coach")} description={t("become_coach_hint")}
          onPress={() => router.push("/(app)/coach-application" as never)} />
      ) : null}
      {availability?.forum ? (
        <SettingsRow label={tBlocks("list_title")} onPress={() => router.push("/(app)/blocked-users" as never)} />
      ) : null}
      <SettingsRow label={t("logout_cta")} chevron={false}
        onPress={() => void logout().then(() => router.replace("/(auth)/welcome" as never))} />
      <SettingsRow label={deleting ? t("delete_account_deleting") : t("delete_account_cta")} danger chevron={false}
        onPress={() => { if (!deleting) setDeleteOpen(true); }} />

      {/* KPSS needs its level before anything is saved: the three guides have different exam dates. */}
      {examSheet ? (
        <SettingsOptionsSheet
          title={examSheet === "type" ? t("exam_sheet_title") : t(coach ? "exam_variant_label_coach" : "exam_variant_label")}
          onClose={() => setExamSheet(null)}
          options={examSheet === "type"
            ? EXAM_TYPES.map((exam) => ({
              label: exam,
              selected: user.examType === exam,
              onPress: () => {
                if (EXAM_CATALOG[exam].variants.length > 0) setExamSheet(exam);
                else { setExamSheet(null); void saveExam(exam, null); }
              },
            }))
            : EXAM_CATALOG[examSheet].variants.map((variant) => ({
              label: variantLabel(variant),
              selected: user.examType === examSheet && user.examVariant === variant,
              onPress: () => { setExamSheet(null); void saveExam(examSheet, variant); },
            }))}
        />
      ) : null}

      {deleteOpen ? (
        <FormSheet visible title={t("delete_account_title")} closeLabel={t("delete_account_cancel")} onClose={() => setDeleteOpen(false)}>
          <AppText variant="body" tone="secondary">{t("delete_account_body")}</AppText>
          {subscriptionStore ? (
            <Button
              label={t("delete_account_manage_store")}
              variant="secondary"
              onPress={() => void openStoreSubscriptions(subscriptionStore, user.id).catch(() => {
                toast.show(t("delete_account_store_open_error"));
              })}
            />
          ) : null}
          <View style={{ gap: space.sm }}>
            <Button label={t("delete_account_cancel")} variant="secondary" onPress={() => setDeleteOpen(false)} />
            <Button label={t("delete_account_confirm")} variant="danger" onPress={() => void deleteAccount()} />
          </View>
        </FormSheet>
      ) : null}
    </SettingsCard>
  );
}
