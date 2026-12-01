import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MentorshipClaimId } from "@mentor/types";
import { MENTORSHIP_BIO_MAX, MENTORSHIP_HEADLINE_MAX } from "@mentor/validation";
import { formatDisplayDate } from "../../lib/display-date.js";
import { haptics } from "../../lib/haptics.js";
import { tabBarClearance } from "../../lib/layout.js";
import {
  fetchCoachRegistrationState,
  updateCoachProfile,
} from "../../lib/mentorship-api.js";
import { extractMentorshipError } from "../../lib/mentorship-view.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle } from "../panel/primitives.js";
import { AppText, Button, Chip, Skeleton, StateView, TextField } from "../ui/index.js";
import { CoachClaimsView } from "./coach-identity-badges.js";
import { MentorshipAction, MentorshipActions } from "./mentorship-action.js";
import { useMentorshipParityTranslations } from "./mentorship-parity-copy.js";

export function CoachProfileView() {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const copy = useMentorshipParityTranslations();
  const { locale } = useLocale();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { palette, space } = useThemeTokens();

  const regQuery = useQuery({
    queryKey: ["mentorship-registration-state"],
    queryFn: fetchCoachRegistrationState,
  });

  const [editing, setEditing] = useState(false);
  const [headlineDraft, setHeadlineDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const registration = regQuery.data?.registration ?? null;

  const updateMutation = useMutation({
    mutationFn: () =>
      updateCoachProfile({
        headline: headlineDraft.trim(),
        bio: bioDraft.trim(),
      }),
    onSuccess: () => {
      void haptics.success();
      setSavedNotice(true);
      setErrorMsg(null);
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ["mentorship-registration-state"] });
    },
    onError: (err) => {
      void haptics.error();
      setErrorMsg(extractMentorshipError(err, tCommon("error_body")));
    },
  });

  const startEdit = () => {
    if (!registration) return;
    setHeadlineDraft(registration.headline);
    setBioDraft(registration.bio);
    setSavedNotice(false);
    setErrorMsg(null);
    setEditing(true);
  };

  const claimsList = registration
    ? (
        [
          registration.institution
            ? {
                claim: "INSTITUTION" as MentorshipClaimId,
                value: registration.institution,
                verified: registration.verifiedClaims.includes("INSTITUTION"),
              }
            : null,
          registration.branch
            ? {
                claim: "BRANCH" as MentorshipClaimId,
                value: registration.branch,
                verified: registration.verifiedClaims.includes("BRANCH"),
              }
            : null,
          registration.years !== null
            ? {
                claim: "YEARS" as MentorshipClaimId,
                value: String(registration.years),
                verified: registration.verifiedClaims.includes("YEARS"),
              }
            : null,
        ].filter(Boolean) as { claim: MentorshipClaimId; value: string; verified: boolean }[]
      )
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: space.lg,
        paddingHorizontal: space.lg,
        paddingBottom: tabBarClearance(insets.bottom),
        gap: space.md,
      }}
      refreshControl={
        <RefreshControl
          refreshing={regQuery.isRefetching}
          onRefresh={() => void regQuery.refetch()}
          tintColor={palette.coachAccent}
        />
      }
    >
      <View style={{ gap: 4 }}>
        <AppText accessibilityRole="header" variant="title">{copy("application_title")}</AppText>
        <AppText variant="body" tone="secondary">
          {copy("profile_subtitle")}
        </AppText>
      </View>

      {regQuery.isLoading ? (
        <Skeleton height={200} />
      ) : regQuery.isError ? (
        <StateView
          title={tCommon("error_title")}
          body={extractMentorshipError(regQuery.error, tCommon("error_body"))}
          actionLabel={tCommon("retry")}
          onAction={() => void regQuery.refetch()}
          tone="error"
        />
      ) : registration === null ? (
        <PanelCard style={{ gap: space.sm }}>
          <PanelCardTitle>{t("profile_empty_title")}</PanelCardTitle>
          <AppText variant="body" tone="secondary">
            {t("coach_profile_missing")}
          </AppText>
          <Button
            label={copy("registration_submit")}
            onPress={() => router.push("/(app)/coach-application" as never)}
          />
        </PanelCard>
      ) : editing ? (
        <PanelCard style={{ gap: space.sm }}>
          <TextField
            label={t("profile_headline_label")}
            value={headlineDraft}
            onChangeText={(val) => {
              setHeadlineDraft(val);
              setErrorMsg(null);
            }}
            maxLength={MENTORSHIP_HEADLINE_MAX}
          />
          <TextField
            label={t("profile_bio_label")}
            value={bioDraft}
            onChangeText={(val) => {
              setBioDraft(val);
              setErrorMsg(null);
            }}
            maxLength={MENTORSHIP_BIO_MAX}
            multiline
            style={{ minHeight: 110, paddingTop: 10, textAlignVertical: "top" }}
          />
          <AppText variant="caption" tone="secondary">
            {t("profile_edit_claims_locked")}
          </AppText>
          {errorMsg ? (
            <AppText variant="caption" tone="danger">
              {errorMsg}
            </AppText>
          ) : null}
          <MentorshipActions>
            <Button
              label={copy("profile_edit_save")}
              disabled={!headlineDraft.trim() || !bioDraft.trim()}
              loading={updateMutation.isPending}
              onPress={() => updateMutation.mutate()}
            />
            <MentorshipAction label={copy("confirm_cancel")} tone="quiet" disabled={updateMutation.isPending} onPress={() => setEditing(false)} />
          </MentorshipActions>
        </PanelCard>
      ) : (
        <PanelCard style={{ gap: space.sm }}>
          <View style={styles.statusRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="cardTitle">{registration.headline}</AppText>
            </View>
            <Chip
              label={copy(`coach_status_${registration.status}`)}
              tone={registration.status === "ACTIVE" ? "default" : "warning"}
            />
          </View>

          <AppText variant="body" tone="secondary">
            {copy(`coach_status_${registration.status}_body`)}
          </AppText>

          {registration.status === "ACTIVE" ? (
            <AppText variant="body">{registration.bio}</AppText>
          ) : null}

          {registration.status === "ACTIVE" && regQuery.data && !regQuery.data.emailVerified ? (
            <AppText variant="caption" tone="warning">
              {t("coach_email_unverified")}
            </AppText>
          ) : null}

          {registration.reviewNote !== null ? (
            <AppText variant="caption" tone="secondary">
              {registration.reviewNote}
              {registration.reviewedAt
                ? ` · ${formatDisplayDate(registration.reviewedAt, locale)}`
                : ""}
            </AppText>
          ) : null}

          <CoachClaimsView claims={claimsList} />

          {savedNotice ? (
            <AppText variant="caption" tone="success">
              {t("profile_saved")}
            </AppText>
          ) : null}

          {registration.status === "ACTIVE" ? (
            <MentorshipActions>
              <Button label={copy("application_open_panel")} onPress={() => router.navigate("/(app)/(tabs)/students")} />
              <Button label={copy("profile_edit")} variant="secondary" onPress={startEdit} />
            </MentorshipActions>
          ) : null}
        </PanelCard>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
});
