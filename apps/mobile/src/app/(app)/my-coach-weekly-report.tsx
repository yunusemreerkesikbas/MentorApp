import { Share, StyleSheet, View, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { MentorshipStackBar } from "../../components/mentorship/coach-identity-badges.js";
import { useMentorshipParityTranslations } from "../../components/mentorship/mentorship-parity-copy.js";
import { MyWeeklyReviewCards } from "../../components/mentorship/student/my-weekly-review-cards.js";
import { Skeleton, StateView } from "../../components/ui/index.js";
import { haptics } from "../../lib/haptics.js";
import { extractMentorshipError, formatWeeklyReportShareText } from "../../lib/mentorship-view.js";
import { fetchMyWeeklyReport } from "../../lib/mentorship-weekly-reports-api.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export default function MyCoachWeeklyReportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, space } = useThemeTokens();
  const { locale } = useLocale();
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const copy = useMentorshipParityTranslations();
  const params = useLocalSearchParams<{ reportId?: string | string[] }>();
  const reportId = Array.isArray(params.reportId) ? params.reportId[0] : params.reportId;

  const reportQuery = useQuery({
    queryKey: ["my-coach", "weekly-report", reportId],
    queryFn: () => fetchMyWeeklyReport(reportId!),
    enabled: Boolean(reportId),
  });

  const report = reportQuery.data ?? null;

  async function handleShare() {
    if (!report) return;
    void haptics.selection();
    const message = formatWeeklyReportShareText(
      report,
      {
        header: (args) => t("weekly_share_header", args),
        focusLine: (args) => t("weekly_share_focus", args),
        activeDaysLine: (args) => t("weekly_share_active_days", args),
        tasksLine: (args) => t("weekly_share_tasks", args),
        mockLine: (args) => t("weekly_share_mock", args),
        evaluationHeading: t("weekly_report_share_title"),
      },
      locale,
    );
    try {
      await Share.share({ message });
    } catch {
      // User dismissed share sheet
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <MentorshipStackBar title={copy("my_weekly_report_title")} onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(app)/my-coach");
      }} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: insets.bottom + space.xl,
          gap: space.md,
        }}
      >
        {!reportId || reportQuery.isError ? (
          <StateView
            title={tCommon("error_title")}
            body={extractMentorshipError(reportQuery.error, tCommon("error_body"))}
            actionLabel={tCommon("retry")}
            onAction={() => void reportQuery.refetch()}
            tone="error"
          />
        ) : reportQuery.isLoading || !report ? (
          <View style={{ gap: space.md }}>
            <Skeleton height={120} />
            <Skeleton height={180} />
          </View>
        ) : (
          <MyWeeklyReviewCards report={report} onShare={() => void handleShare()} />
        )}
      </ScrollView>
    </View>
  );
}


const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
});
