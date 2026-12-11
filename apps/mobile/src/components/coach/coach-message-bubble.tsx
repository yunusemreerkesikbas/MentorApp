import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { LikeIcon } from "@solar-icons/react-native/linear/like";
import { DislikeIcon } from "@solar-icons/react-native/linear/dislike";
import { RestartIcon } from "@solar-icons/react-native/linear/restart";
import { ApiClientError } from "@mentor/api-client";
import type { CoachActionStatus, CoachMessageDto } from "@mentor/types";
import { createCommunityCoachPlanTask, decideCoachAction, setCoachMessageFeedback } from "../../lib/coach-api.js";
import { createPlanTask } from "../../lib/coaching-api.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Chip } from "../ui/index.js";
import { CoachCopyReplyButton } from "./coach-copy-reply-button.js";

export interface CoachMessageBubbleProps {
  message: CoachMessageDto;
  onActionMutated: () => void;
  /** Only on the newest Puhu reply while nothing is being sent (web `lastCoachId`). */
  onRegenerate?: () => void;
  onFeedbackSaved?: (id: string, feedback: number | null) => void;
  /** Set when the thread came from a community question: its tasks go through the thread. */
  communityConversationId?: string | null;
  suggestedTaskStatus?: "pending" | "added";
  onSuggestedTaskChange?: (id: string, status: "pending" | "added" | undefined) => void;
}

export function CoachMessageBubble({
  message,
  onActionMutated,
  onRegenerate,
  onFeedbackSaved,
  communityConversationId,
  suggestedTaskStatus,
  onSuggestedTaskChange,
}: CoachMessageBubbleProps) {
  const tPuhu = useTranslations("puhu");
  const router = useRouter();
  const t = useTranslations("coach");
  const tDash = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const { palette, radii, space, touchTargets } = useThemeTokens();

  const [actionStatus, setActionStatus] = useState<CoachActionStatus | undefined>(
    message.actionStatus,
  );
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const suggestedAdded = suggestedTaskStatus === "added";
  const [feedback, setFeedback] = useState<number | null>(message.feedback);

  const isUser = message.role === "USER";

  const handleDecision = async (decision: "ACCEPT" | "CANCEL") => {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await decideCoachAction(message.id, { decision });
      setActionStatus(res.status);
      haptics.success();
      onActionMutated();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.body.message : tCommon("error_body"));
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddSuggestedTask = async () => {
    if (!message.suggestedTask || suggestedTaskStatus || actionBusy) return;
    setActionBusy(true);
    onSuggestedTaskChange?.(message.id, "pending");
    setActionError(null);
    try {
      const task = { title: message.suggestedTask.title, subject: message.suggestedTask.subject };
      await (communityConversationId ? createCommunityCoachPlanTask(communityConversationId, task) : createPlanTask(task));
      onSuggestedTaskChange?.(message.id, "added");
      haptics.success();
      onActionMutated();
    } catch (err) {
      onSuggestedTaskChange?.(message.id, undefined);
      setActionError(err instanceof ApiClientError ? err.body.message : tCommon("error_body"));
    } finally {
      setActionBusy(false);
    }
  };

  const handleFeedback = async (next: 1 | -1) => {
    const value = feedback === next ? null : next;
    setFeedback(value);
    haptics.selection();
    try {
      await setCoachMessageFeedback(message.id, value);
      onFeedbackSaved?.(message.id, value);
    } catch {
      setFeedback((current) => current === value ? feedback : current);
    }
  };

  if (isUser) {
    return (
      <View
        style={[
          styles.userBubble,
          {
            backgroundColor: palette.ctaPlayBg,
            borderRadius: radii.card,
            padding: space.md,
          },
        ]}
      >
        <AppText variant="body" style={{ color: palette.ctaPlayInk }}>
          {message.content}
        </AppText>
      </View>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      <AppText variant="body" tone="main">
        {message.content}
      </AppText>

      {/* Official Countdown Data Card (Guardrail §4 #1 — verbatim, never paraphrased) */}
      {message.officialCountdown ? (
        <View
          style={[
            styles.subBox,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderRadius: radii.inner,
              padding: space.md,
              gap: 4,
            },
          ]}
        >
          <AppText variant="caption" tone="secondary">
            {message.officialCountdown.examName} · {tDash("countdown_title")}
          </AppText>
          <AppText variant="cardTitle" tabularNums>
            {tDash("countdown_days", {
              days: message.officialCountdown.daysRemaining,
            })}
          </AppText>
          <AppText variant="caption">
            {message.officialCountdown.examDateLabel}
          </AppText>
          <AppText variant="micro" tone="muted">
            {tDash("countdown_source", {
              source: message.officialCountdown.source,
            })}
          </AppText>
        </View>
      ) : null}

      {/* Proposed Coach Action */}
      {message.action ? (
        <View
          style={[
            styles.subBox,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderRadius: radii.inner,
              padding: space.md,
              gap: space.sm,
            },
          ]}
        >
          <AppText variant="cardTitle">{message.action.label}</AppText>
          {actionStatus === "ACCEPTED" || actionStatus === "COMPLETED" ? (
            <Chip label={t("action_accepted")} tone="success" />
          ) : actionStatus === "CANCELLED" ? (
            <Chip label={t("action_cancelled")} tone="default" />
          ) : (
            <View style={styles.rowBtns}>
              <View style={{ flex: 1 }}>
                <Button
                  label={t("action_accept_cta")}
                  onPress={() => void handleDecision("ACCEPT")}
                  disabled={actionBusy}
                  variant="primary"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={t("action_cancel_cta")}
                  onPress={() => void handleDecision("CANCEL")}
                  disabled={actionBusy}
                  variant="secondary"
                />
              </View>
            </View>
          )}
          {actionError ? (
            <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {actionError}
            </AppText>
          ) : null}
        </View>
      ) : message.suggestedTask ? (
        <View
          style={[
            styles.subBox,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderRadius: radii.inner,
              padding: space.md,
              gap: space.sm,
            },
          ]}
        >
          <AppText variant="body">{message.suggestedTask.title}</AppText>
          {suggestedAdded ? (
            <Chip label={t("suggested_task_added")} tone="success" />
          ) : (
            <Button
              label={t("add_suggested_task_cta")}
              onPress={() => void handleAddSuggestedTask()}
              disabled={actionBusy || suggestedTaskStatus === "pending"}
              variant="primary"
            />
          )}
          {actionError ? (
            <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {actionError}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {/* Verified Editorial Sources */}
      {message.sources.length > 0 ? (
        <View style={{ gap: 4 }}>
          <AppText variant="micro" tone="muted">
            {t("sources_label")}
          </AppText>
          <View style={styles.chipRow}>
            {message.sources.map((src) => (
              <Chip
                key={src.slug}
                label={src.title}
                tone="default"
                onPress={() => {
                  haptics.selection();
                  router.push({
                    pathname: "/(app)/knowledge" as never,
                    params: { slug: src.slug },
                  });
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {/* Helpful / Feedback Row */}
      <View style={styles.feedbackRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("helpful_yes")}
          accessibilityState={{ selected: feedback === 1 }}
          style={{ minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.xs }}
          hitSlop={6}
          onPress={() => void handleFeedback(1)}
        >
          <LikeIcon size={16} color={feedback === 1 ? palette.success : palette.muted} />
          <AppText
            variant="micro"
            tone={feedback === 1 ? "success" : "muted"}
          >
            {t("helpful_yes")}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("helpful_no")}
          accessibilityState={{ selected: feedback === -1 }}
          style={{ minHeight: touchTargets.min, flexDirection: "row", alignItems: "center", gap: space.xs }}
          hitSlop={6}
          onPress={() => void handleFeedback(-1)}
        >
          <DislikeIcon size={16} color={feedback === -1 ? palette.warning : palette.muted} />
          <AppText
            variant="micro"
            tone={feedback === -1 ? "warning" : "muted"}
          >
            {t("helpful_no")}
          </AppText>
        </Pressable>
        <CoachCopyReplyButton text={message.content} />
        {onRegenerate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tPuhu("regenerate")}
            style={{ minWidth: touchTargets.min, minHeight: touchTargets.min, alignItems: "center", justifyContent: "center" }}
            onPress={onRegenerate}
          >
            <RestartIcon size={18} color={palette.muted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userBubble: {
    alignSelf: "flex-end",
    maxWidth: "85%",
  },
  subBox: {
    borderWidth: 1,
  },
  rowBtns: {
    flexDirection: "row",
    gap: 8,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  feedbackRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
  },
});
