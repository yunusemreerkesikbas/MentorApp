import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import { createForumTagSuggestionSchema } from "@mentor/validation";
import { useQuery } from "@tanstack/react-query";
import { communityTagChoices } from "../../lib/community-discovery.js";
import { listForumTags, suggestForumTag } from "../../lib/forum-api.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Chip, Skeleton, TextField } from "../ui/index.js";
import { useCommunityCopy } from "./community-copy.js";
import { useForumTrends } from "./community-trends.js";

export function CommunityComposerTags({ selected, onToggle, allowSuggestion, disabled }: {
  selected: string[];
  onToggle: (id: string) => void;
  allowSuggestion: boolean;
  disabled: boolean;
}) {
  const t = useCommunityCopy();
  const community = useTranslations("community");
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const request = useRef(false);
  const tags = useQuery({ queryKey: ["forum", "tags"], queryFn: listForumTags });
  const trends = useForumTrends(6);
  const { matches, suggestionName } = communityTagChoices(tags.data ?? [], selected, trends.data?.items.map((tag) => tag.id) ?? [], query);
  const suggestionLabel = sending ? t("question_tag_suggesting") : t("question_tag_suggest_action", { tag: suggestionName ?? "" });
  const suggestionDisabled = disabled || sending || (suggestionName?.length ?? 0) > 80 || Boolean(feedback && !feedback.error);

  async function suggest() {
    if (request.current || disabled || !allowSuggestion) return;
    const input = createForumTagSuggestionSchema.safeParse({ name: suggestionName });
    if (!input.success) return;
    request.current = true;
    setSending(true);
    setFeedback(null);
    try {
      const result = await suggestForumTag(input.data);
      setFeedback({ text: t("question_tag_suggested", { tag: result.normalizedSlug }) });
    } catch (error) {
      setFeedback({ text: error instanceof ApiClientError ? error.message : t("question_tag_suggest_error"), error: true });
    } finally {
      request.current = false;
      setSending(false);
    }
  }

  return (
    <View style={styles.section}>
      <AppText variant="cardTitle">{allowSuggestion ? t("question_tags_label") : community("composer_tags_label")}</AppText>
      {allowSuggestion ? <AppText variant="caption" tone="secondary">{t("question_tags_hint")}</AppText> : null}
      <TextField label={t("question_tag_search")} value={query} onChangeText={(text) => {
        setQuery(text);
        setFeedback(null);
      }} maxLength={81} autoCapitalize="none" autoCorrect={false} editable={!disabled && !sending} />
      {tags.isLoading ? <Skeleton height={44} /> : tags.isError ? (
        <Button label={t("search_retry")} variant="secondary" onPress={() => void tags.refetch()} />
      ) : matches.length > 0 ? (
        <View style={styles.tags}>
          {matches.map((tag) => {
            const active = selected.includes(tag.id);
            const canToggle = !disabled && (active || selected.length < 3);
            return <Chip key={tag.id} label={`#${tag.slug}`} selected={active}
              onPress={canToggle ? () => onToggle(tag.id) : undefined} style={!canToggle ? styles.disabled : undefined} />;
          })}
        </View>
      ) : suggestionName ? (
        <>
          <AppText tone="secondary">{t("question_no_tags")}</AppText>
          {allowSuggestion ? (
            <Pressable accessibilityRole="button" accessibilityLabel={suggestionLabel}
              accessibilityState={{ disabled: suggestionDisabled, busy: sending }}
              disabled={suggestionDisabled} onPress={() => void suggest()}
              style={({ pressed }) => [styles.suggest, {
                minHeight: touchTargets.comfortable, padding: space.sm, borderRadius: radii.button,
                borderColor: palette.border, backgroundColor: pressed ? palette.surfaceHover : palette.surface,
                opacity: suggestionDisabled ? 0.55 : 1,
              }]}>
              <AppText variant="cardTitle" style={styles.suggestLabel}>{suggestionLabel}</AppText>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {feedback ? <AppText accessibilityLiveRegion="polite" tone={feedback.error ? "danger" : "secondary"}>{feedback.text}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  disabled: { opacity: 0.5 },
  suggest: { justifyContent: "center", borderWidth: 1 },
  suggestLabel: { textAlign: "center" },
});
