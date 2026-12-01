import { StyleSheet, View } from "react-native";
import type { MentorshipDataScopeKey } from "@mentor/types";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { PanelCard, PanelCardTitle, ProgressLine } from "../../panel/primitives.js";
import { AppText } from "../../ui/index.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

const PRIVATE_SCOPE = ["AI_CHAT", "NOTES", "NOTEBOOK", "EMAIL"] as const;

export function MentorshipScopeRows({
  scope,
  valueForKey,
  planRate,
}: {
  scope: readonly MentorshipDataScopeKey[];
  valueForKey?: (key: MentorshipDataScopeKey) => string | null;
  planRate?: number | null;
}) {
  const t = useTranslations("students");
  const copy = useMentorshipParityTranslations();
  const { palette, space } = useThemeTokens();
  return (
    <View>
      {scope.map((key, index) => (
        <View
          key={key}
          style={{
            gap: space.xs,
            paddingVertical: space.sm,
            borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
            borderTopColor: palette.playLine,
          }}
        >
          <AppText variant="cardTitle">{copy(`scope_label_${key}`)}</AppText>
          <AppText variant="caption" tone="secondary">
            {valueForKey?.(key) ?? t(`scope_${key}`)}
          </AppText>
          {key === "PLAN_TASK_TITLES" && planRate != null ? (
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <ProgressLine value={Math.round(planRate * 100)} max={100} label="" />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function MentorshipPrivateScope({ invitation = false }: { invitation?: boolean }) {
  const copy = useMentorshipParityTranslations();
  const { space } = useThemeTokens();
  return (
    <View style={{ gap: space.xs }}>
      <PanelCardTitle>{copy(invitation ? "invitation_scope_never" : "scope_never_title")}</PanelCardTitle>
      {PRIVATE_SCOPE.map((item) => (
        <AppText key={item} variant="body" tone="secondary">• {copy(`scope_never_${item}`)}</AppText>
      ))}
      <AppText variant="caption" tone="secondary">{copy("scope_never_keep")}</AppText>
    </View>
  );
}

export function InvitationScopeCard({ scope }: { scope: readonly MentorshipDataScopeKey[] }) {
  const copy = useMentorshipParityTranslations();
  const { palette, space } = useThemeTokens();
  return (
    <PanelCard style={{ gap: space.md }}>
      <PanelCardTitle>{copy("invitation_scope_title")}</PanelCardTitle>
      <View style={{ gap: space.xs }}>
        <AppText variant="cardTitle">{copy("invitation_scope_sees")}</AppText>
        <MentorshipScopeRows scope={scope} />
      </View>
      <MentorshipPrivateScope invitation />
      <AppText
        variant="caption"
        tone="secondary"
        style={{ paddingTop: space.sm, borderTopColor: palette.playLine, borderTopWidth: StyleSheet.hairlineWidth }}
      >
        {copy("scope_coach_writes")}
      </AppText>
    </PanelCard>
  );
}
