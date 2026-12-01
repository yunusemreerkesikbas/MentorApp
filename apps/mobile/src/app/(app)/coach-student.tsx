import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MentorshipRosterRowDto } from "@mentor/types";
import { MentorshipStackBar } from "../../components/mentorship/coach-identity-badges.js";
import { CoachStudentFollowupsTab } from "../../components/mentorship/coach/coach-student-followups-tab.js";
import { CoachStudentHeader } from "../../components/mentorship/coach/coach-student-header.js";
import { CoachStudentOverviewTab } from "../../components/mentorship/coach/coach-student-overview-tab.js";
import { CoachStudentPlanningTab } from "../../components/mentorship/coach/coach-student-planning-tab.js";
import { CoachStudentWeekHero } from "../../components/mentorship/coach/coach-student-week-hero.js";
import { CoachStudentWeeklyTab } from "../../components/mentorship/coach/coach-student-weekly-tab.js";
import { useMentorshipParityTranslations } from "../../components/mentorship/mentorship-parity-copy.js";
import { ActionSheet } from "../../components/panel/primitives.js";
import {
  ConfirmDialog,
  Skeleton,
  SlidingTabs,
  StateView,
} from "../../components/ui/index.js";
import { haptics } from "../../lib/haptics.js";
import {
  endStudentLink,
  fetchStudentReport,
  setStudentAttention,
} from "../../lib/mentorship-api.js";
import { extractMentorshipError } from "../../lib/mentorship-view.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";

type DetailTab = "overview" | "planning" | "followups" | "weekly";

export default function CoachStudentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { palette, space } = useThemeTokens();
  const t = useTranslations("students");
  const tCommon = useTranslations("common");
  const copy = useMentorshipParityTranslations();
  const params = useLocalSearchParams<{
    studentId?: string | string[];
    tab?: string | string[];
    round?: string;
  }>();
  const studentId = Array.isArray(params.studentId)
    ? params.studentId[0]
    : params.studentId;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const routeTab: DetailTab = rawTab === "planning" || rawTab === "followups" || rawTab === "weekly"
    ? rawTab
    : "overview";
  const [tab, setTab] = useState(routeTab);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const overviewOffset = useRef(0);
  const noteOffset = useRef(0);
  useEffect(() => setTab(routeTab), [routeTab]);

  const [roundOrder] = useState(() => params.round === "1"
    ? queryClient.getQueryData<MentorshipRosterRowDto[]>(["mentorship-roster", "ACTIVE"])?.filter((row) => row.metrics && row.needsAttention) ?? []
    : []);
  const nextStudent = roundOrder[roundOrder.findIndex((row) => row.studentId === studentId) + 1];

  const reportQuery = useQuery({
    queryKey: ["mentorship-report", studentId],
    queryFn: () => fetchStudentReport(studentId!),
    enabled: Boolean(studentId),
  });

  const attentionMutation = useMutation({
    mutationFn: (attended: boolean) => setStudentAttention(studentId!, attended),
    onSuccess: () => {
      void haptics.selection();
      void queryClient.invalidateQueries({ queryKey: ["mentorship-report", studentId] });
      void queryClient.invalidateQueries({ queryKey: ["mentorship-roster", "ACTIVE"] });
    },
    onError: (err) => toast.show(extractMentorshipError(err, tCommon("error_body"))),
  });

  const endLinkMutation = useMutation({
    mutationFn: () => endStudentLink(studentId!),
    onSuccess: async () => {
      void haptics.success();
      await queryClient.invalidateQueries({ queryKey: ["mentorship-roster"] });
      await queryClient.invalidateQueries({ queryKey: ["mentorship-overview"] });
      router.back();
    },
    onError: (err) => toast.show(extractMentorshipError(err, tCommon("error_body"))),
  });

  const report = reportQuery.data ?? null;

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <MentorshipStackBar
        title={copy("report_back")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.navigate("/(app)/(tabs)/students");
        }}
      />
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: insets.bottom + space.xl,
          gap: space.md,
        }}
      >
        {!studentId || reportQuery.isError ? (
          <StateView
            title={tCommon("error_title")}
            body={extractMentorshipError(reportQuery.error, tCommon("error_body"))}
            actionLabel={tCommon("retry")}
            onAction={() => void reportQuery.refetch()}
            tone="error"
          />
        ) : reportQuery.isLoading || !report ? (
          <Skeleton height={220} />
        ) : (
          <>
            <CoachStudentHeader
              report={report}
              inRound={params.round === "1" && roundOrder.length > 0}
              nextStudent={nextStudent}
              marking={attentionMutation.isPending}
              onAttention={() => attentionMutation.mutate(report.needsAttention)}
              onMenu={() => setMenuOpen(true)}
            />

            <SlidingTabs
              compact
              items={[
                { id: "overview", label: t("detail_tab_overview") },
                { id: "planning", label: t("detail_tab_planning") },
                { id: "followups", label: t("detail_tab_followups") },
                { id: "weekly", label: t("detail_tab_weekly") },
              ]}
              value={tab}
              onChange={setTab}
              accessibilityLabel={t("detail_tabs_label")}
            />

            {tab === "overview" ? (
              <>
                <CoachStudentWeekHero
                  report={report}
                  onPlan={() => {
                    setTab("planning");
                    scroll.current?.scrollTo({ y: 0, animated: false });
                  }}
                  onNote={() => scroll.current?.scrollTo({
                    y: overviewOffset.current + noteOffset.current,
                    animated: false,
                  })}
                />
                <View onLayout={(event) => { overviewOffset.current = event.nativeEvent.layout.y; }}>
                  <CoachStudentOverviewTab report={report} onNoteLayout={(y) => { noteOffset.current = y; }} />
                </View>
              </>
            ) : null}
            {tab === "planning" ? <CoachStudentPlanningTab report={report} onClose={() => setTab("overview")} /> : null}
            {tab === "followups" ? <CoachStudentFollowupsTab studentId={report.studentId} studentName={report.studentDisplayName} /> : null}
            {tab === "weekly" ? <CoachStudentWeeklyTab studentId={report.studentId} studentName={report.studentDisplayName} onClose={() => setTab("overview")} /> : null}
          </>
        )}
      </ScrollView>

      <ActionSheet
        title={menuOpen ? copy("more_actions") : null}
        actions={endLinkMutation.isPending ? [] : [
          { label: t("end_student_link_cta"), tone: "danger", onPress: () => setConfirmEndOpen(true) },
        ]}
        onClose={() => setMenuOpen(false)}
      />
      <ConfirmDialog
        visible={confirmEndOpen}
        title={t("end_student_confirm_title")}
        message={t("end_student_confirm_body", {
          name: report?.studentDisplayName ?? "",
        })}
        confirmLabel={t("my_coach_end_confirm_action")}
        cancelLabel={t("cancel_preview_cta")}
        destructive
        onCancel={() => setConfirmEndOpen(false)}
        onConfirm={() => {
          setConfirmEndOpen(false);
          endLinkMutation.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
});
