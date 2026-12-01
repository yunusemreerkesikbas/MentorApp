import { useRef, useState, type ComponentRef } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { CoachCohortBriefCard } from "../../../components/mentorship/coach/coach-cohort-brief-card.js";
import { CoachFollowupInboxCard } from "../../../components/mentorship/coach/coach-followup-inbox-card.js";
import { CoachInviteSeatsCard } from "../../../components/mentorship/coach/coach-invite-seats-card.js";
import { CoachRosterRail } from "../../../components/mentorship/coach/coach-roster-rail.js";
import { CoachRoundCard } from "../../../components/mentorship/coach/coach-round-card.js";
import {
  CoachRosterList,
  type RosterFilterTab,
} from "../../../components/mentorship/coach/coach-roster-list.js";
import { Skeleton, StateView } from "../../../components/ui/index.js";
import { tabBarClearance } from "../../../lib/layout.js";
import {
  fetchCoachRegistrationState,
  fetchCohortBrief,
  fetchMentorshipOverview,
  fetchRoster,
} from "../../../lib/mentorship-api.js";
import { extractMentorshipError } from "../../../lib/mentorship-view.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export default function CoachStudentsScreen() {
  const tCommon = useTranslations("common");
  const insets = useSafeAreaInsets();
  const { palette, space } = useThemeTokens();
  const [tab, setTab] = useState<RosterFilterTab>("ACTIVE");
  const [inboxTick, setInboxTick] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const rosterOffset = useRef(0);

  const overviewQuery = useQuery({
    queryKey: ["mentorship-overview"],
    queryFn: fetchMentorshipOverview,
  });

  const regStateQuery = useQuery({
    queryKey: ["mentorship-registration-state"],
    queryFn: fetchCoachRegistrationState,
  });

  const activeQuery = useQuery({
    queryKey: ["mentorship-roster", "ACTIVE"],
    queryFn: () => fetchRoster("ACTIVE"),
  });

  const endedQuery = useQuery({
    queryKey: ["mentorship-roster", "ENDED"],
    queryFn: () => fetchRoster("ENDED"),
    enabled: tab === "ENDED",
  });

  const cohortBriefQuery = useQuery({
    queryKey: ["mentorship-cohort-brief"],
    queryFn: fetchCohortBrief,
  });

  const isLoading = activeQuery.isLoading;
  const isRefreshing =
    overviewQuery.isRefetching ||
    activeQuery.isRefetching ||
    cohortBriefQuery.isRefetching;

  const handleRefresh = () => {
    setInboxTick((n) => n + 1);
    void Promise.all([
      overviewQuery.refetch(),
      regStateQuery.refetch(),
      activeQuery.refetch(),
      cohortBriefQuery.refetch(),
      ...(tab === "ENDED" ? [endedQuery.refetch()] : []),
    ]);
  };

  const activeRows = activeQuery.data ?? [];
  const hasActiveStudents = activeRows.some((row) => row.metrics !== null);
  const invitation = (
    <CoachInviteSeatsCard
      overview={overviewQuery.data ?? null}
      registrationState={regStateQuery.data ?? null}
      inline={!hasActiveStudents}
    />
  );

  return (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={{
        paddingTop: space.lg,
        paddingHorizontal: space.lg,
        paddingBottom: tabBarClearance(insets.bottom),
        gap: space.lg,
      }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={palette.coachAccent}
        />
      }
    >
      {isLoading ? (
        <View style={{ gap: space.sm }}>
          <Skeleton height={260} />
          <Skeleton height={180} />
        </View>
      ) : activeQuery.isError ? (
        <StateView
          title={tCommon("error_title")}
          body={extractMentorshipError(activeQuery.error, tCommon("error_body"))}
          actionLabel={tCommon("retry")}
          onAction={() => void activeQuery.refetch()}
          tone="error"
        />
      ) : (
        <>
          <CoachRoundCard
            activeRows={activeRows}
            onAllStudents={() => scroll.current?.scrollTo({ y: rosterOffset.current, animated: false })}
            invitation={invitation}
          />
          <CoachFollowupInboxCard reloadSignal={inboxTick} />
          <View onLayout={(event) => { rosterOffset.current = event.nativeEvent.layout.y; }}>
            <CoachRosterList
              tab={tab}
              onTabChange={setTab}
              activeRows={activeRows}
              endedRows={endedQuery.data ?? []}
              endedLoading={endedQuery.isLoading}
              endedError={endedQuery.isError}
              onRetryEnded={() => void endedQuery.refetch()}
            />
          </View>
          {hasActiveStudents ? invitation : null}
          <CoachRosterRail />
          <CoachCohortBriefCard
            cohortBrief={cohortBriefQuery.data ?? null}
            hasActiveStudents={hasActiveStudents}
          />
        </>
      )}
    </ScrollView>
  );
}
