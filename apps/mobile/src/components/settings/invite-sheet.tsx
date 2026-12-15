import { useEffect, useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { setStringAsync } from "expo-clipboard";
import { SquareShareLineIcon } from "@solar-icons/react-native/bold/square-share-line";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { CheckCircleIcon } from "@solar-icons/react-native/linear/check-circle";
import { CopyIcon } from "@solar-icons/react-native/linear/copy";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import type { InviteCodeView } from "@mentor/types";
import { inviteCodeSchema } from "@mentor/validation";
import { fetchInviteCard, redeemFriendInvite } from "../../lib/coaching-api.js";
import { copyCoachReply } from "../../lib/copy-coach-reply.js";
import { formatCount } from "../../lib/economy-sheets.js";
import { haptics } from "../../lib/haptics.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { FormSheet, LedgeButton } from "../panel/primitives.js";
import { AppText, Skeleton, SnugText, TextField } from "../ui/index.js";
import { InviteTable } from "./invite-table.js";
import { SheetError } from "./sheet-error.js";

const INVITE_KEY = ["economy", "invite"];
const COPIED_MS = 2000;

/** The web's invite landing (`/davet/<code>`, `/en/invite/<code>`): it works with or without the app. */
const inviteLink = (code: string, locale: string) =>
  `https://puhukoc.com${locale === "en" ? "/en/invite/" : "/davet/"}${encodeURIComponent(code)}`;

/** "Davet et": the table, the code and the share button; entering a friend's code happens in the same sheet. */
export function InviteSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("earned");
  const { locale } = useLocale();
  const { palette } = useThemeTokens();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [entering, setEntering] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  // A failed request answers null, so "no data and not fetching" is the error.
  const invite = useQuery({ queryKey: INVITE_KEY, queryFn: fetchInviteCard });
  const card = invite.data;

  const redeem = useMutation({
    mutationFn: redeemFriendInvite,
    onSuccess: async () => {
      haptics.success();
      toast.show(t("redeem_saved"));
      await queryClient.invalidateQueries({ queryKey: INVITE_KEY });
      setEntering(false);
    },
    onError: (cause) => {
      haptics.error();
      setError(cause instanceof ApiClientError && cause.body.message ? cause.body.message : t("redeem_failed"));
    },
  });
  const submit = () => {
    if (redeem.isPending) return;
    const parsed = inviteCodeSchema.safeParse(code);
    setError(parsed.success ? null : t("redeem_invalid"));
    if (parsed.success) redeem.mutate(parsed.data);
  };
  const share = () => {
    if (!card) return;
    haptics.selection();
    // Rejects only when the share sheet could not open; the code is still there to copy.
    void Share.share({ message: t("invite_share_message", { link: inviteLink(card.code, locale) }) }).catch(() => undefined);
  };

  const quiet = (label: string, onPress: () => void, color: string, arrow = false) => (
    <Pressable accessibilityRole="button" disabled={redeem.isPending} onPress={onPress} style={styles.quiet}>
      <SnugText style={[styles.quietText, { color }]}>{label}</SnugText>
      {arrow ? <AltArrowRightIcon size={16} color={color} /> : null}
    </Pressable>
  );
  const cta = t(entering ? (redeem.isPending ? "redeem_saving" : "redeem_cta") : "invite_share");
  const footer = card ? (
    <View>
      <LedgeButton accessibilityLabel={cta} onPress={entering ? submit : share}>
        {(ink) => (
          <>
            {entering ? null : <SquareShareLineIcon size={20} color={ink} />}
            <AppText style={[styles.cta, { color: ink }]}>{cta}</AppText>
          </>
        )}
      </LedgeButton>
      {entering ? quiet(t("redeem_cancel"), () => { setEntering(false); setError(null); }, palette.secondary)
        : card.redeemed ? <View style={styles.quiet}><SnugText style={[styles.quietText, { color: palette.success }]}>{t("redeemed", { name: card.redeemed.inviterDisplayName })}</SnugText></View>
        : card.canRedeem ? quiet(t("redeem_open"), () => setEntering(true), palette.playSelectedInk, true)
        : null}
    </View>
  ) : undefined;

  return (
    <FormSheet visible title={t("invite")} closeLabel={t("close")} onClose={onClose} closeDisabled={redeem.isPending} footer={footer}>
      {!card ? (
        invite.isFetching
          ? <><Skeleton height={196} borderRadius={24} /><Skeleton height={56} /><Skeleton height={64} borderRadius={18} /></>
          : <SheetError message={t("invite_error")} onRetry={() => void invite.refetch()} />
      ) : entering ? (
        <>
          <Headline title={t("redeem_title")} line={t("redeem_line")} />
          <View style={styles.field}>
            <TextField label={t("redeem_label")} placeholder={t("redeem_placeholder")} value={code} errorMessage={error}
              onChangeText={(next) => { setCode(next); setError(null); }} onSubmitEditing={submit} editable={!redeem.isPending}
              autoFocus autoCapitalize="characters" autoCorrect={false} autoComplete="off" returnKeyType="done" maxLength={24} />
            <AppText variant="caption" tone="secondary">{t("redeem_disclosure")}</AppText>
          </View>
        </>
      ) : (
        <>
          <InviteTable joined={card.joined} onInvite={share} />
          <InviteHeadline card={card} />
          <CodeRow code={card.code} />
        </>
      )}
    </FormSheet>
  );
}

function Headline({ title, line }: { title: string; line: string }) {
  return (
    <View style={styles.headline}>
      <AppText accessibilityRole="header" style={styles.headlineTitle}>{title}</AppText>
      <AppText tone="secondary" style={styles.headlineLine}>{line}</AppText>
    </View>
  );
}

/** How many joined and how many went Premium; never which of them did. */
function InviteHeadline({ card }: { card: InviteCodeView }) {
  const t = useTranslations("earned");
  const { locale } = useLocale();
  const { joinedCount: joined, convertedCount: converted, rewardCoin } = card;
  const reward = rewardCoin > 0
    ? t(converted > 0 ? "invite_line_next" : "invite_line", { coin: formatCount(rewardCoin, locale) })
    : null;
  if (joined === 0) return <Headline title={t("invite_headline")} line={reward ?? ""} />;
  const count = t(converted > 0 ? "invite_joined_converted" : "invite_joined", { joined, converted });
  return <Headline title={t("invite_headline_joined")} line={[count, reward].filter(Boolean).join(" ")} />;
}

function CodeRow({ code }: { code: string }) {
  const t = useTranslations("earned");
  const toast = useToast();
  const { palette, touchTargets } = useThemeTokens();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (await copyCoachReply(code, setStringAsync)) {
      haptics.success();
      setCopied(true);
    } else toast.show(t("invite_copy_failed"));
  };
  const ink = copied ? palette.success : palette.playSelectedInk;
  const Icon = copied ? CheckCircleIcon : CopyIcon;

  return (
    <View style={[styles.codeRow, { borderColor: palette.playLine }]}>
      <View accessible accessibilityLabel={`${t("invite_code")}: ${code}`} style={styles.codeText}>
        <AppText variant="caption" tone="secondary">{t("invite_code")}</AppText>
        <AppText numberOfLines={1} adjustsFontSizeToFit style={styles.code}>{code}</AppText>
      </View>
      <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" onPress={() => void copy()}
        style={[styles.copy, { minHeight: touchTargets.comfortable }]}>
        <Icon size={20} color={ink} />
        <SnugText style={[styles.quietText, { color: ink }]}>{t(copied ? "invite_copied" : "invite_copy")}</SnugText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cta: { fontSize: 16, lineHeight: 22, fontWeight: "800" },
  quiet: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  quietText: { fontWeight: "800" },
  headline: { gap: 6 },
  headlineTitle: { fontSize: 22, lineHeight: 28, fontWeight: "900", textAlign: "center" },
  headlineLine: { fontSize: 15, lineHeight: 21, fontWeight: "600", textAlign: "center" },
  field: { gap: 8 },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 2, borderRadius: 18, paddingVertical: 8, paddingLeft: 16, paddingRight: 8 },
  codeText: { flex: 1, minWidth: 0 },
  code: { fontSize: 17, lineHeight: 22, fontWeight: "900", letterSpacing: 0.5 },
  copy: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8 },
});
