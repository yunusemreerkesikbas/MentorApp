import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useMutation } from "@tanstack/react-query";
import type { MentorshipInvitationPreviewDto, MyCoachDto } from "@mentor/types";
import { haptics } from "../../../lib/haptics.js";
import { acceptInvitation, previewInvitation } from "../../../lib/mentorship-api.js";
import { extractMentorshipError, parseInviteCodeFromInput } from "../../../lib/mentorship-view.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { CompanionBubble } from "../../panel/companion-bubble.js";
import { PanelCard } from "../../panel/primitives.js";
import { AppText, Button, TextField } from "../../ui/index.js";
import { CoachAvatar, CoachClaimsView } from "../coach-identity-badges.js";
import { MentorshipAction, MentorshipActions } from "../mentorship-action.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";
import { InvitationScopeCard } from "./mentorship-scope.js";

export function CoachInvitationForm({
  current,
  initialCode,
  onAccepted,
  onOpenCoach,
}: {
  current: MyCoachDto | null;
  initialCode?: string;
  onAccepted: (coach: MyCoachDto) => void;
  onOpenCoach: () => void;
}) {
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const copy = useMentorshipParityTranslations();
  const { palette, radii, space } = useThemeTokens();
  const [codeDraft, setCodeDraft] = useState(initialCode ?? "");
  const [preview, setPreview] = useState<(MentorshipInvitationPreviewDto & { code: string }) | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [returnToField, setReturnToField] = useState(false);
  const normalizedCode = parseInviteCodeFromInput(codeDraft);
  const sameCoach = current && preview && (
    current.coachUsername && preview.coachUsername
      ? current.coachUsername === preview.coachUsername
      : current.coachDisplayName === preview.coachDisplayName
  );

  const showError = (err: unknown) => {
    void haptics.error();
    setErrorMsg(extractMentorshipError(err, tCommon("error_body")));
  };

  const previewMutation = useMutation({
    mutationFn: previewInvitation,
    onSuccess: (data, code) => {
      void haptics.selection();
      setErrorMsg(null);
      setPreview({ ...data, code });
    },
    onError: showError,
  });

  const acceptMutation = useMutation({
    mutationFn: acceptInvitation,
    onSuccess: (coach) => {
      void haptics.success();
      onAccepted(coach);
    },
    onError: showError,
  });

  function editCode() {
    setPreview(null);
    setErrorMsg(null);
    setReturnToField(true);
  }

  return (
    <View style={{ gap: space.lg }}>
      {preview ? <AppText variant="body" tone="secondary">{copy("invitation_subtitle")}</AppText> : null}
      {current ? (
        <PanelCard style={{ gap: space.xs }}>
          <View style={styles.identity}>
            <CoachAvatar name={current.coachDisplayName} size={40} />
            <View style={styles.identityText}>
              <AppText variant="cardTitle">
                {copy("invitation_already_linked_title", { name: current.coachDisplayName })}
              </AppText>
              <AppText variant="caption" tone="secondary">{copy("invitation_already_linked_body")}</AppText>
            </View>
          </View>
          <MentorshipAction label={copy("invitation_already_linked_cta")} onPress={onOpenCoach} />
        </PanelCard>
      ) : null}
      {!preview ? (
        <>
          <CompanionBubble mood="encouraging" text={copy("invitation_puhu")} />
          <PanelCard style={{ gap: space.sm }}>
            <TextField
              label={copy("invitation_code_label")}
              value={codeDraft}
              onChangeText={(value) => {
                setCodeDraft(value);
                setErrorMsg(null);
              }}
              placeholder={copy("invitation_code_placeholder")}
              hint={copy("invitation_code_help")}
              errorMessage={errorMsg}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus={returnToField}
              returnKeyType="go"
              onSubmitEditing={() => {
                if (normalizedCode && !previewMutation.isPending) previewMutation.mutate(normalizedCode);
              }}
            />
            <View style={styles.start}>
              <Button
                label={copy("invitation_check")}
                disabled={!normalizedCode}
                loading={previewMutation.isPending}
                onPress={() => previewMutation.mutate(normalizedCode)}
              />
            </View>
          </PanelCard>
        </>
      ) : (
        <>
          <View style={[styles.code, { backgroundColor: palette.surfaceAlt, borderRadius: radii.inner, gap: space.sm, paddingHorizontal: space.sm }]}>
            <AppText variant="caption" style={styles.identityText}>
              {copy("invitation_code_chip")} {preview.code.length > 20 ? `${preview.code.slice(0, 15)}…${preview.code.slice(-4)}` : preview.code}
            </AppText>
            <MentorshipAction label={copy("invitation_change_code")} disabled={acceptMutation.isPending} onPress={editCode} />
          </View>
          <PanelCard style={{ gap: space.md }}>
            <View style={styles.identity}>
              <CoachAvatar name={preview.coachDisplayName} size={72} />
              <View style={styles.identityText}>
                <AppText variant="caption" tone="coach">{copy("invitation_from_eyebrow")}</AppText>
                <AppText accessibilityRole="header" variant="sectionHeading">{preview.coachDisplayName}</AppText>
                {preview.coachUsername ? <AppText variant="caption" tone="secondary">@{preview.coachUsername}</AppText> : null}
              </View>
            </View>
            {preview.coachProfile ? (
              <>
                <AppText variant="cardTitle">{preview.coachProfile.headline}</AppText>
                <AppText variant="body" tone="secondary">{preview.coachProfile.bio}</AppText>
                <CoachClaimsView claims={preview.coachProfile.claims} />
              </>
            ) : (
              <AppText variant="caption" tone="secondary">{t("coach_profile_unknown")}</AppText>
            )}
          </PanelCard>
          <InvitationScopeCard scope={preview.dataScope} />
          <PanelCard style={{ gap: space.sm }}>
            <AppText variant="body">{copy("invitation_assure")}</AppText>
            {errorMsg || current ? (
              <AppText
                accessibilityLiveRegion="polite"
                variant="caption"
                style={{ backgroundColor: palette.playSelected, color: palette.main, borderRadius: radii.inner, padding: space.sm }}
              >
                {errorMsg ?? (sameCoach
                  ? copy("invitation_same_coach", { name: current!.coachDisplayName })
                  : copy("invitation_blocked", { name: current!.coachDisplayName }))}
              </AppText>
            ) : null}
            {!current ? (
              <MentorshipActions>
                <Button
                  label={copy("invitation_accept")}
                  loading={acceptMutation.isPending}
                  onPress={() => acceptMutation.mutate(preview.code)}
                />
                <MentorshipAction label={copy("confirm_cancel")} disabled={acceptMutation.isPending} onPress={editCode} tone="quiet" />
              </MentorshipActions>
            ) : null}
          </PanelCard>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  identityText: { flex: 1, minWidth: 0, gap: 2 },
  code: { flexDirection: "row", alignItems: "center" },
  start: { alignItems: "flex-start" },
});
