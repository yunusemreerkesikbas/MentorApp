import type { ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { MentorshipStackBar } from "../mentorship/coach-identity-badges.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export function PreferenceScreenFrame({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const { palette } = useThemeTokens();
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <MentorshipStackBar title={title} onBack={() => router.canGoBack()
        ? router.back() : router.replace("/(app)/vision-board")} />
      {children}
    </View>
  );
}
