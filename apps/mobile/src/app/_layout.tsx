import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, View } from "react-native";
import { nativeBuildVersion } from "expo-application";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { isCoach } from "@mentor/core";
import { CoachOnWebScreen } from "../components/coach-on-web-screen.js";
import { StateView } from "../components/ui/index.js";
import { UpdateAppScreen } from "../components/update-app-screen.js";
import { isBuildSupported, updateScreenFor } from "../lib/app-update.js";
import { initCrashReporting, withCrashReporting } from "../lib/crash-reporting.js";
import { APP_FONTS } from "../lib/fonts.js";
import { STUDENT_CORE_ONLY } from "../lib/release-scope.js";
import { AuthProvider, useAuth } from "../providers/auth-provider.js";
import { AvailabilityProvider, useAppAvailability } from "../providers/availability-provider.js";
import { I18nProvider, useTranslations } from "../providers/i18n-provider.js";
import { QueryProvider } from "../providers/query-provider.js";
import { ThemeProvider, useThemeTokens } from "../providers/theme-provider.js";

initCrashReporting();

function RootNavigator() {
  const { mode, palette, space } = useThemeTokens();
  const { user, status, retryRestore } = useAuth();
  const tCommon = useTranslations("common");
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { availability, isLoading: availabilityLoading } = useAppAvailability();
  // No screen opens before the session and the first availability answer are in (a failed request
  // counts). Opening one and then swapping it for the update screen would lose a cold deep link's
  // target. Once per app start: a later retry reports loading again and must not close their work.
  const [started, setStarted] = useState(false);
  const settled = (status === "authenticated" || status === "anonymous") && !availabilityLoading;
  // Signed in and past the update question for this app start: a later answer never covers their work.
  const [inside, setInside] = useState(false);
  const updateScreen = updateScreenFor({
    supported: isBuildSupported(nativeBuildVersion, availability?.minimumBuild?.[Platform.OS === "ios" ? "ios" : "android"]),
    status,
    inside,
  });

  useEffect(() => {
    if (settled) setStarted(true);
  }, [settled]);

  useEffect(() => {
    if (status === "authenticated" && !availabilityLoading && !updateScreen) setInside(true);
  }, [status, availabilityLoading, updateScreen]);

  return (
    <>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      {status === "unreachable" ? (
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            backgroundColor: palette.bg,
            paddingTop: insets.top,
            paddingHorizontal: space.lg,
          }}
        >
          <StateView
            title={tCommon("error_title")}
            body={tCommon("offline_restore_body")}
            actionLabel={tCommon("retry")}
            onAction={retryRestore}
            tone="error"
          />
        </View>
      ) : !started && !settled ? (
        <View style={{ flex: 1, backgroundColor: palette.bg, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="small" color={palette.secondary} accessibilityLabel={tCommon("loading")} />
        </View>
      ) : updateScreen ? (
        <UpdateAppScreen onDismiss={updateScreen === "dismissible" ? () => setInside(true) : undefined} />
      ) : STUDENT_CORE_ONLY && isCoach(user) ? (
        <CoachOnWebScreen />
      ) : (
        // Android is edge-to-edge, so the window no longer resizes for the keyboard: without
        // this every field in the lower half of a screen ends up typed blind.
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.bg },
              animation: reduced ? "fade" : "default",
            }}
          />
        </KeyboardAvoidingView>
      )}
    </>
  );
}

function RootLayout() {
  // Text would otherwise paint once in the system font and jump to Nunito a frame later.
  const [fontsLoaded] = useFonts(APP_FONTS);
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <I18nProvider>
            <QueryProvider>
              <AuthProvider>
                <AvailabilityProvider>
                  <RootNavigator />
                </AvailabilityProvider>
              </AuthProvider>
            </QueryProvider>
          </I18nProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default withCrashReporting(RootLayout);
