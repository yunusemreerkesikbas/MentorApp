import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import { isCoach } from "@mentor/core";
import { MentorshipStackBar } from "../../components/mentorship/coach-identity-badges.js";
import { ProfileEditor } from "../../components/profile/profile-editor.js";
import { SettingsIdentity } from "../../components/settings/settings-identity.js";
import { AppText, Button, Card, ScreenLoadingSkeleton, StateView } from "../../components/ui/index.js";
import { fetchStudentProfile, resendProfileVerification } from "../../lib/profile-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

export default function StudentProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout, setUserFromServer } = useAuth();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("profile");
  const common = useTranslations("common");
  const toast = useToast();
  const client = useQueryClient();
  const key = ["student-profile", user?.id] as const;
  const profile = useQuery({
    queryKey: key, queryFn: ({ signal }) => fetchStudentProfile(signal),
    enabled: !!user && !isCoach(user), staleTime: 0, refetchOnMount: "always",
  });
  const verify = useMutation({ mutationFn: resendProfileVerification, onSuccess: () => toast.show(t("verificationSent")) });
  const [editing, setEditing] = useState(false);
  const [signInReason, setSignInReason] = useState<"emailChanged" | "reauth">();
  const [signingOut, setSigningOut] = useState(false);
  const current = profile.data ?? user;

  if (isCoach(user)) return <Redirect href="/(app)/(tabs)/coach-profile" />;

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <MentorshipStackBar title={t("title")} onBack={() => router.canGoBack()
        ? router.back() : router.replace("/(app)/(tabs)/settings")} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xl, gap: space.lg }}>
        {profile.isError ? <StateView title={t("loadError")} tone="error"
          body={profile.error instanceof ApiClientError ? profile.error.body.message : common("offline_banner")}
          actionLabel={common("retry")} onAction={() => void profile.refetch()} /> : null}
        {current ? <>
          <SettingsIdentity user={current} onEdit={() => setEditing(true)} />
          {signInReason ? <StateView title={t("signIn")} body={t(signInReason)} actionLabel={signingOut ? undefined : t("signIn")}
            onAction={() => {
              setSigningOut(true);
              void logout().catch(() => undefined).finally(() => router.replace("/(auth)/login"));
            }} /> : <Button label={t("edit")} onPress={() => setEditing(true)} />}
          <Card style={{ gap: space.md }}>
            <AppText variant="caption" tone="secondary">{t("email")}</AppText>
            <AppText selectable>{current.email}</AppText>
            {current.bio ? <><AppText variant="caption" tone="secondary">{t("bio")}</AppText><AppText>{current.bio}</AppText></> : null}
            {current.website ? <><AppText variant="caption" tone="secondary">{t("website")}</AppText><AppText selectable>{current.website}</AppText></> : null}
            {!current.emailVerified && !signInReason && !verify.isSuccess ? <Button variant="secondary"
              label={t("verifyEmail")} loading={verify.isPending} onPress={() => verify.mutate()} /> : null}
            {verify.isError ? <AppText tone="danger" accessibilityRole="alert">
              {verify.error instanceof ApiClientError ? verify.error.body.message : t("verificationError")}
            </AppText> : null}
          </Card>
        </> : profile.isPending ? <ScreenLoadingSkeleton /> : null}
      </ScrollView>
      {current && editing ? <ProfileEditor user={current} onClose={() => setEditing(false)} onSave={(updated) => {
        void client.cancelQueries({ queryKey: key }).then(() => client.setQueryData(key, updated));
        setUserFromServer(updated);
        setEditing(false);
        toast.show(t("saved"));
      }} onSignInAgain={(reason) => {
        setEditing(false);
        setSignInReason(reason);
      }} /> : null}
    </View>
  );
}
