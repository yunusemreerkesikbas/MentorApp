import type { ReactNode } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hasCompletedOnboarding, isCoach } from "@mentor/core";
import { ApiClientError } from "@mentor/api-client";
import { AppText, Button, Card, ScreenLoadingSkeleton } from "../../components/ui/index.js";
import { formatMessage } from "../../i18n/index.js";
import { inviteEn } from "../../i18n/invite-en.js";
import { inviteTr } from "../../i18n/invite-tr.js";
import { art } from "../../lib/art.js";
import { fetchInviteCard, previewFriendInvite, redeemFriendInvite } from "../../lib/coaching-api.js";
import { haptics } from "../../lib/haptics.js";
import { readInviteCode, rememberPendingReferral } from "../../lib/pending-referral.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

/**
 * `puhukoc.com/davet/PUHU-XXXXXXXX` opened in the app (the web's invite landing). Nothing is
 * redeemed by arriving:
 *
 * - a visitor, or a student mid-onboarding: the welcome; its buttons remember the code, and the
 *   app shell brings the student back here to accept once they are in (`(app)/_layout`);
 * - an onboarded student who can still use an invite: one button to accept; one who came with an
 *   invite already, or can no longer use one, gets the calm standing card;
 * - a coach, a dead link or a malformed code: the notice; a failed lookup: the notice with a retry.
 *
 * No discount line: the invite discount is a web checkout promise and the app sells through the
 * stores.
 */
export default function InviteLinkScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { palette, space } = useThemeTokens();
  const { locale } = useLocale();
  const { status, user } = useAuth();
  const copy = locale === "en" ? inviteEn : inviteTr;
  const t = (key: keyof typeof inviteTr, params?: Record<string, string | number>) =>
    formatMessage(copy[key], params);

  const code = readInviteCode(useLocalSearchParams<{ code?: string }>().code);
  const signedIn = status === "authenticated" && Boolean(user);
  const onboarded = user ? hasCompletedOnboarding(user) : false;
  const coach = isCoach(user);
  const canAccept = signedIn && onboarded && !coach;

  const preview = useQuery({
    queryKey: ["invite-preview", code],
    queryFn: () => previewFriendInvite(code!),
    enabled: Boolean(code) && status !== "loading",
    retry: false,
  });
  const own = useQuery({
    queryKey: ["economy", "invite"],
    queryFn: fetchInviteCard,
    enabled: canAccept && Boolean(code),
  });
  const accept = useMutation({
    mutationFn: () => redeemFriendInvite(code!),
    onSuccess: () => {
      haptics.success();
      void queryClient.invalidateQueries({ queryKey: ["economy"] });
    },
    onError: () => haptics.error(),
  });

  // The entry gate sends everyone on to their own place: welcome, onboarding or the Panel.
  const home = () => router.replace("/" as never);
  const dead =
    !code || coach || (preview.error instanceof ApiClientError && preview.error.status === 404);

  let card: ReactNode;
  if (status === "loading" || (!dead && preview.isLoading) || (canAccept && own.isLoading)) {
    card = <ScreenLoadingSkeleton />;
  } else if (dead || !preview.data) {
    const failed = !dead;
    card = (
      <Notice
        puhu="encouraging"
        title={t(failed ? "failed_title" : "invalid_title")}
        body={t(failed ? "failed_body" : "invalid_body")}
      >
        {failed ? <Button label={t("retry")} onPress={() => void preview.refetch()} /> : null}
        <Button
          variant={failed ? "secondary" : "primary"}
          label={t(onboarded ? "go_panel" : "invalid_cta")}
          onPress={home}
        />
      </Notice>
    );
  } else if (canAccept && accept.isSuccess) {
    card = (
      <Notice puhu="happy" title={t("accepted")}>
        <Button label={t("go_panel")} onPress={home} />
      </Notice>
    );
  } else if (canAccept && own.data?.redeemed) {
    card = (
      <Notice puhu="happy" title={t("redeemed_state", { name: own.data.redeemed.inviterDisplayName })}>
        <Button label={t("go_panel")} onPress={home} />
      </Notice>
    );
  } else if (canAccept && own.data && !own.data.canRedeem) {
    card = (
      <Notice puhu="encouraging" title={t("closed_title")} body={t("closed_body")}>
        <Button label={t("go_panel")} onPress={home} />
      </Notice>
    );
  } else {
    const name = preview.data.inviterDisplayName;
    const remember = (to: string) => {
      rememberPendingReferral(code!);
      router.replace(to as never);
    };
    // A failed own-invite lookup still lets them accept: the API judges the redeem.
    card = (
      <Notice puhu="happy" title={t("title", { name })} body={t("body")}>
        <View style={[styles.codeBox, { backgroundColor: palette.surfaceAlt }]}>
          <AppText variant="caption" tone="secondary">
            {t("code_label")}
          </AppText>
          <AppText style={styles.code} selectable>
            {code}
          </AppText>
        </View>
        <AppText variant="caption" tone="secondary" style={styles.center}>
          {t("disclosure", { name })}
        </AppText>
        {canAccept ? (
          <>
            <Button label={t("accept")} loading={accept.isPending} onPress={() => accept.mutate()} />
            {accept.isError ? (
              <AppText variant="caption" tone="danger" style={styles.center} accessibilityLiveRegion="polite">
                {accept.error instanceof ApiClientError ? accept.error.body.message : t("accept_failed")}
              </AppText>
            ) : null}
          </>
        ) : (
          <>
            <Button
              label={t("start")}
              onPress={() => remember(signedIn ? "/(onboarding)" : "/(auth)/signup")}
            />
            {signedIn ? null : (
              <Button variant="secondary" label={t("login")} onPress={() => remember("/(auth)/login")} />
            )}
          </>
        )}
      </Notice>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: palette.bg }}
      contentContainerStyle={[
        styles.page,
        {
          paddingTop: insets.top + space.lg,
          paddingBottom: insets.bottom + space.lg,
          paddingHorizontal: space.lg,
        },
      ]}
    >
      {card}
    </ScrollView>
  );
}

function Notice({
  puhu,
  title,
  body,
  children,
}: {
  puhu: "happy" | "encouraging";
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <Card style={styles.card}>
      <Image
        source={puhu === "happy" ? art.puhuHappy : art.puhuEncouraging}
        style={styles.puhu}
        resizeMode="contain"
        accessible={false}
      />
      <AppText variant="cardTitle" accessibilityRole="header" style={styles.center}>
        {title}
      </AppText>
      {body ? (
        <AppText variant="body" tone="secondary" style={styles.center}>
          {body}
        </AppText>
      ) : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center" },
  card: { gap: 12 },
  puhu: { width: 128, height: 128, alignSelf: "center" },
  center: { textAlign: "center" },
  codeBox: {
    alignSelf: "center",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  code: { fontWeight: "800", letterSpacing: 1 },
});
