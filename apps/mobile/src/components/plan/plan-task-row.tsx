import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { CheckIcon } from "@solar-icons/react-native/bold/check";
import { MenuDotsIcon } from "@solar-icons/react-native/linear/menu-dots";
import { UserRoundedIcon } from "@solar-icons/react-native/linear/user-rounded";
import { isCoachAssigned } from "@mentor/core";
import type { PlanTaskDto } from "@mentor/types";
import { colors, colorsDark } from "@mentor/ui/tokens";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { EASE_OUT } from "../ui/motion.js";
import { AppText } from "../ui/text.js";

/** The web's `PlanTaskRow`: checkbox, title, meta line, coach note, "⋯" menu. `dense` is Timeline's. */
export function PlanTaskRow({
  task,
  readOnly,
  busy,
  onToggle,
  onOpenMenu,
  onStartSession,
  dense = false,
}: {
  task: PlanTaskDto;
  readOnly: boolean;
  busy: boolean;
  onToggle: () => void;
  onOpenMenu: () => void;
  onStartSession: () => void;
  /** Timeline's tighter row (web `dense` at phone width); the 44dp hit areas stay. */
  dense?: boolean;
}) {
  const { palette } = useThemeTokens();
  const t = useTranslations("plan");
  const reduced = useReducedMotion();
  const done = task.status === "DONE";
  const chipText = palette.mode === "dark" ? colorsDark.chipText : colors.chipText;
  const locked = busy || readOnly;
  const checkScale = useSharedValue(1);
  const prevDoneRef = useRef(done);

  useEffect(() => {
    const prev = prevDoneRef.current;
    prevDoneRef.current = done;
    if (!prev && done && !reduced) {
      checkScale.set(0.86);
      checkScale.set(
        withSequence(
          withTiming(1.08, { duration: 110, easing: EASE_OUT }),
          withSpring(1, { duration: 220, dampingRatio: 0.72, reduceMotion: ReduceMotion.System }),
        ),
      );
    }
  }, [checkScale, done, reduced]);

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.get() }],
  }));

  return (
    <View style={[styles.row, dense && styles.rowDense]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={task.title}
        accessibilityState={{ checked: done, disabled: locked }}
        disabled={locked}
        onPress={onToggle}
        style={[styles.checkHit, locked && styles.disabled]}
      >
        <Animated.View style={checkStyle}>
          <View
            key={done ? "done" : "todo"}
            style={[
              styles.checkBox,
              dense && styles.checkBoxDense,
              {
                borderColor: done ? palette.progress : palette.secondary,
                backgroundColor: done ? palette.progress : "transparent",
              },
            ]}
          >
            {done ? <CheckIcon size={dense ? 12 : 16} color="#FFFFFF" /> : null}
          </View>
        </Animated.View>
      </Pressable>

      <View style={styles.body}>
        <AppText
          style={[
            styles.title,
            dense && styles.titleDense,
            done
              ? { color: palette.secondary, textDecorationLine: "line-through", opacity: 0.7 }
              : { color: palette.main },
          ]}
        >
          {task.title}
        </AppText>
        <View style={[styles.meta, dense && styles.metaDense]}>
          {task.subject ? (
            // One line, as with the form's chips: at 2.625 density the measured width rounds short and
            // "TYT MATEMATİK" showed as "TYT".
            <AppText numberOfLines={1} style={[styles.subject, dense && styles.tinyDense, { color: chipText }]}>
              {task.subject.toLocaleUpperCase("tr")}
            </AppText>
          ) : null}
          {task.durationMinutes != null ? (
            <AppText tone="secondary" style={[styles.metaText, dense && styles.metaTextDense]}>
              {t("duration_minutes", { minutes: task.durationMinutes })}
            </AppText>
          ) : null}
          {isCoachAssigned(task) ? (
            <View style={styles.coachBadge}>
              <UserRoundedIcon size={dense ? 11 : 12} color={palette.progress} />
              <AppText style={[styles.coachText, dense && styles.tinyDense, { color: palette.progress }]}>
                {t("coach_assigned")}
              </AppText>
            </View>
          ) : null}
          {!done && !readOnly ? (
            <Pressable accessibilityRole="link" hitSlop={12} onPress={onStartSession}>
              <AppText style={[styles.startSession, dense && styles.startSessionDense, { color: palette.progress }]}>
                {`${t("start_session")} →`}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {/* The coach's instruction belongs on the row, not behind a tap (as on the web). */}
        {task.coachNote ? (
          <AppText
            style={[
              styles.note,
              dense && styles.noteDense,
              { borderLeftColor: palette.progress, color: done ? palette.secondary : palette.main },
            ]}
          >
            {task.coachNote}
          </AppText>
        ) : null}
      </View>

      {!readOnly ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("task_menu_aria", { title: task.title })}
          disabled={busy}
          onPress={onOpenMenu}
          style={({ pressed }) => [styles.menu, (pressed || busy) && styles.disabled]}
        >
          <MenuDotsIcon size={22} color={palette.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.4,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
  },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 2,
    marginTop: 4,
  },
  subject: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  coachBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  coachText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "700",
  },
  startSession: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
  },
  note: {
    marginTop: 6,
    paddingLeft: 8,
    borderLeftWidth: 2,
    fontSize: 12,
    lineHeight: 17,
  },
  rowDense: {
    minHeight: 44,
    gap: 6,
    paddingVertical: 6,
  },
  checkBoxDense: {
    width: 20,
    height: 20,
  },
  titleDense: {
    fontSize: 14,
    lineHeight: 20,
  },
  metaDense: {
    marginTop: 2,
    columnGap: 6,
  },
  tinyDense: {
    fontSize: 9,
    lineHeight: 13,
  },
  metaTextDense: {
    fontSize: 11,
    lineHeight: 15,
  },
  startSessionDense: {
    fontSize: 11,
    lineHeight: 15,
  },
  noteDense: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 14,
  },
  menu: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
