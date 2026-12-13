import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ApiClientError } from "@mentor/api-client";
import type { ForumPollView } from "@mentor/types";
import { CheckCircleIcon } from "@solar-icons/react-native/bold/check-circle";
import { votePoll } from "../../lib/forum-api.js";
import { haptics } from "../../lib/haptics.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";

function formatPollEndDate(iso: string, locale: "tr" | "en"): string {
  try {
    return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ForumPollCard({
  poll,
  onUpdated,
}: {
  poll: ForumPollView;
  onUpdated: (next: ForumPollView) => void;
}) {
  const { locale } = useLocale();
  const { palette } = useThemeTokens();
  const t = useTranslations("community");
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const sortedOptions = useMemo(
    () => [...poll.options].sort((a, b) => a.position - b.position),
    [poll.options],
  );

  const isOpen = poll.status === "ACTIVE";
  const interactive = isOpen && poll.canVote;

  async function handleVote(optionId: string) {
    if (!interactive || votingOptionId) return;
    haptics.selection();
    setVotingOptionId(optionId);
    setErrorText(null);
    try {
      const next = await votePoll(poll.id, optionId);
      onUpdated(next);
    } catch (err) {
      setErrorText(err instanceof ApiClientError ? err.message : t("poll_vote_error"));
    } finally {
      setVotingOptionId(null);
    }
  }

  return (
    <View style={styles.options}>
      {sortedOptions.map((option) => {
        const isSelected = poll.myOptionId === option.id;
        const pct = Math.max(0, Math.min(100, option.percentage ?? 0));
        const showResult = poll.resultsVisible && option.percentage !== null;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected, disabled: !interactive }}
            disabled={!interactive || votingOptionId !== null}
            onPress={() => void handleVote(option.id)}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: palette.surfaceAlt, opacity: pressed || votingOptionId === option.id ? 0.7 : 1 },
            ]}
          >
            {showResult && pct > 0 ? (
              // The full-size frame makes the percentage count the whole row, its padding included.
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={[styles.fill, { width: `${pct}%`, backgroundColor: palette.playSelected }]} />
              </View>
            ) : null}
            <AppText style={[styles.optionText, { fontWeight: isSelected ? "800" : "700" }]}>{option.text}</AppText>
            {isSelected ? <CheckCircleIcon size={17} color={palette.playSelectedInk} /> : null}
            {showResult ? (
              <AppText tabularNums style={styles.percent}>
                {locale === "tr" ? `%${Math.round(pct)}` : `${Math.round(pct)}%`}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}

      {errorText ? <AppText variant="caption" tone="danger">{errorText}</AppText> : null}

      <AppText tone="muted" tabularNums style={styles.footer}>
        {`${t("poll_votes", { count: poll.totalVoteCount })} · ${isOpen
          ? t("poll_ends_at", { date: formatPollEndDate(poll.endsAt, locale) })
          : t("poll_closed")}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: 6 },
  option: { minHeight: 44, borderRadius: 12, overflow: "hidden", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  fill: { flex: 1 },
  optionText: { flex: 1, fontSize: 14, lineHeight: 19 },
  percent: { fontSize: 13, lineHeight: 18, fontWeight: "800" },
  footer: { fontSize: 12.5, lineHeight: 18, fontWeight: "600" },
});
