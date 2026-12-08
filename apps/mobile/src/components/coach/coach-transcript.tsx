import { memo, useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View, type ListRenderItem } from "react-native";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import type { CoachMessageDto } from "@mentor/types";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button } from "../ui/index.js";
import { CoachMessageBubble } from "./coach-message-bubble.js";

export type LiveCoachReply = { user: string | null; coach: string; replacing?: string };

interface CoachTranscriptProps {
  messages: CoachMessageDto[];
  live: LiveCoachReply | null;
  lastCoachId: string | null;
  busy: boolean;
  communityConversationId: string | null;
  hasOlder: boolean;
  loadingOlder: boolean;
  olderError: boolean;
  historyBusy: boolean;
  onLoadOlder: () => void;
  onRegenerate: () => void;
  onFeedbackSaved: (id: string, feedback: number | null) => void;
  onActionMutated: () => void;
}

const MessageBubble = memo(CoachMessageBubble);
const keepReadingPosition = { minIndexForVisible: 1, autoscrollToTopThreshold: 16 };
const ignoreMutation = () => undefined;

export function CoachTranscript({
  messages, live, lastCoachId, busy, communityConversationId, hasOlder, loadingOlder,
  olderError, historyBusy, onLoadOlder, onRegenerate, onFeedbackSaved, onActionMutated,
}: CoachTranscriptProps) {
  const t = useTranslations("coach");
  const common = useTranslations("common");
  const puhu = useTranslations("puhu");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const list = useRef<FlatList<CoachMessageDto>>(null);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  // Keep local task acknowledgements when virtualization unmounts a bubble.
  const [suggestedTasks, setSuggestedTasks] = useState<Record<string, "pending" | "added" | undefined>>({});
  const onSuggestedTaskChange = useCallback((id: string, status: "pending" | "added" | undefined) => {
    setSuggestedTasks((current) => ({ ...current, [id]: status }));
  }, []);
  const replacing = live?.replacing;
  const replacementText = replacing ? live?.coach : undefined;

  const renderMessage = useCallback<ListRenderItem<CoachMessageDto>>(({ item }) => (
    item.id === replacing && replacementText
      ? <AppText variant="body" tone="main">{replacementText}</AppText>
      : <MessageBubble
          message={item}
          onActionMutated={onActionMutated}
          onRegenerate={item.id === lastCoachId && !busy ? onRegenerate : undefined}
          onFeedbackSaved={onFeedbackSaved}
          communityConversationId={communityConversationId}
          suggestedTaskStatus={suggestedTasks[item.id]}
          onSuggestedTaskChange={onSuggestedTaskChange}
        />
  ), [replacing, replacementText, onActionMutated, lastCoachId, busy, onRegenerate, onFeedbackSaved, communityConversationId, suggestedTasks, onSuggestedTaskChange]);

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        ref={list}
        inverted
        data={messages}
        renderItem={renderMessage}
        maintainVisibleContentPosition={keepReadingPosition}
        removeClippedSubviews={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={({ nativeEvent }) => setAwayFromLatest(nativeEvent.contentOffset.y > touchTargets.min)}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingVertical: space.sm, paddingHorizontal: space.lg, gap: space.md }}
        ListHeaderComponent={<View>
          {live && !replacing ? (
            <View style={{ gap: space.md, paddingBottom: space.md }}>
              {live.user ? <MessageBubble
                message={{ id: "live-user", role: "USER", content: live.user, sources: [], feedback: null, createdAt: "" }}
                onActionMutated={ignoreMutation}
              /> : null}
              {live.coach ? <AppText variant="body" tone="main">{live.coach}</AppText> : (
                <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <ActivityIndicator color={palette.secondary} />
                  <AppText variant="caption" tone="secondary">{puhu("typing")}</AppText>
                </View>
              )}
            </View>
          ) : null}
        </View>}
        ListFooterComponent={hasOlder || olderError ? (
          <View style={{ alignItems: "center", gap: space.xs }}>
            {olderError ? <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {t("older_messages_error")}
            </AppText> : null}
            <Button
              label={olderError ? common("retry") : t("load_older_messages")}
              variant="secondary"
              loading={loadingOlder}
              disabled={busy || historyBusy}
              onPress={onLoadOlder}
            />
          </View>
        ) : undefined}
      />
      {awayFromLatest ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("scroll_to_latest")}
          onPress={() => list.current?.scrollToOffset({ offset: 0, animated: false })}
          style={{
            position: "absolute", bottom: space.sm, alignSelf: "center",
            minWidth: touchTargets.min, minHeight: touchTargets.min,
            alignItems: "center", justifyContent: "center", backgroundColor: palette.surface,
            borderWidth: 1, borderColor: palette.border, borderRadius: radii.pill,
          }}
        >
          <AltArrowDownIcon size={20} color={palette.main} />
        </Pressable>
      ) : null}
    </View>
  );
}
