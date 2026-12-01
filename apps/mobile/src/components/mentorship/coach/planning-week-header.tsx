import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { formatWeekRangeLabel, formatWeekdayShort, shiftDate, weekDates } from "@mentor/core";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { formatDisplayDate } from "../../../lib/display-date.js";
import { useLocale } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { AppText } from "../../ui/index.js";
import { useMentorshipParityTranslations } from "../mentorship-parity-copy.js";

export function PlanningWeekHeader({
  week,
  selected,
  today,
  maxDate,
  countTasks,
  onWeek,
  onSelect,
}: {
  week: string;
  selected: string;
  today: string;
  maxDate: string;
  countTasks: (day: string) => number;
  onWeek: (week: string) => void;
  onSelect: (iso: string) => void;
}) {
  const { locale } = useLocale();
  const copy = useMentorshipParityTranslations();
  const { palette, radii, space, touchTargets } = useThemeTokens();
  const end = shiftDate(week, 6);
  const next = shiftDate(week, 7);
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.weekNav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy("weekly_report_previous_week")}
          style={[styles.icon, { width: touchTargets.min, height: touchTargets.min }]}
          onPress={() => onWeek(shiftDate(week, -7))}
        >
          <AltArrowLeftIcon size={20} color={palette.main} />
        </Pressable>
        <View style={styles.weekDate}>
          <AppText variant="cardTitle" style={styles.center}>{formatWeekRangeLabel(week, end, locale)}</AppText>
          {today >= week && today <= end ? (
            <AppText variant="caption" tone="secondary" style={styles.center}>{copy("my_weekly_report_this_week")}</AppText>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy("weekly_report_next_week")}
          accessibilityState={{ disabled: next > maxDate }}
          disabled={next > maxDate}
          style={[styles.icon, { width: touchTargets.min, height: touchTargets.min }]}
          onPress={() => onWeek(next)}
        >
          <AltArrowRightIcon size={20} color={next > maxDate ? palette.muted : palette.main} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {weekDates(week).map((iso) => {
          const active = iso === selected;
          const disabled = iso > maxDate;
          const count = countTasks(iso);
          return (
            <Pressable
              key={iso}
              accessibilityRole="button"
              accessibilityLabel={copy("plan_panel_day_label", { date: formatDisplayDate(`${iso}T12:00:00.000Z`, locale), count })}
              accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              onPress={() => onSelect(iso)}
              style={[
                styles.day,
                {
                  minWidth: touchTargets.min, minHeight: touchTargets.comfortable,
                  borderColor: active ? palette.ctaPlayBg : palette.playLine,
                  borderRadius: radii.inner,
                  backgroundColor: active ? palette.playSelected : palette.surface,
                },
              ]}
            >
              <AppText variant="micro" tone="secondary" style={styles.center}>{formatWeekdayShort(iso, locale)}</AppText>
              <AppText variant="cardTitle" style={styles.center}>{Number(iso.slice(-2))}</AppText>
              {count > 0 ? <AppText variant="micro" tone="coach">{count}</AppText> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  weekNav: { flexDirection: "row", alignItems: "center", gap: 4 },
  icon: { alignItems: "center", justifyContent: "center" },
  weekDate: { flex: 1, minWidth: 0 },
  center: { textAlign: "center" },
  days: { flexGrow: 1, flexDirection: "row", gap: 2 },
  day: { flexGrow: 1, alignItems: "center", justifyContent: "center", borderWidth: 1, paddingVertical: 4 },
});
