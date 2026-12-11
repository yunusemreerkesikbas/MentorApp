import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  PLAN_ADAPTATION_MINUTE_CHOICES,
  PLAN_ADAPTATION_NOTE_MAX,
  type PlanWindowDay,
} from "@mentor/core";
import { useLocale, useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { MinuteEntryCard } from "../../onboarding-play/minute-entry-card.js";
import { PlayGridCard, PlayOptionRow } from "../../onboarding-play/play-choice.js";
import { AppText, TextField } from "../../ui/index.js";

/** Step bodies of the "Puhu'yla planla" wizard (the web's brief steps); the wizard owns state. */

const tag = (locale: string) => (locale === "en" ? "en-GB" : "tr-TR");

export function DaysStep({
  title,
  window,
  selected,
  rhythmWeekdays,
  onToggle,
}: {
  title: string;
  window: readonly PlanWindowDay[];
  selected: readonly number[];
  /** The weekdays the student studied on most; badged so a pre-pick never looks arbitrary. */
  rhythmWeekdays: readonly number[];
  onToggle: (weekday: number) => void;
}) {
  const t = useTranslations("plan");
  const { locale } = useLocale();
  const { space } = useThemeTokens();
  return (
    <View accessibilityLabel={title} style={{ gap: space.sm }}>
      {rhythmWeekdays.length > 0 ? (
        <AppText variant="caption" tone="secondary">
          {t("coach_adaptation_days_rhythm")}
        </AppText>
      ) : null}
      {window.map((day, index) => {
        const when =
          index === 0
            ? t("coach_adaptation_today")
            : index === 1
              ? t("coach_adaptation_tomorrow")
              : day.date.toLocaleDateString(tag(locale), { day: "numeric", month: "long" });
        return (
          <PlayOptionRow
            key={day.weekday}
            multiple
            label={day.date.toLocaleDateString(tag(locale), { weekday: "long" })}
            sub={
              rhythmWeekdays.includes(day.weekday) ? `${when} · ${t("coach_adaptation_rhythm_badge")}` : when
            }
            selected={selected.includes(day.weekday)}
            onSelect={() => onToggle(day.weekday)}
          />
        );
      })}
    </View>
  );
}

export function MinutesStep({
  title,
  minutes,
  goalMinutes,
  rhythmMinutes,
  onSelect,
}: {
  title: string;
  minutes: number | null;
  goalMinutes: number | null;
  rhythmMinutes: number | null;
  onSelect: (minutes: number | null) => void;
}) {
  const t = useTranslations("plan");
  const { palette, space } = useThemeTokens();
  const choices = PLAN_ADAPTATION_MINUTE_CHOICES as readonly number[];
  const [custom, setCustom] = useState(() => minutes != null && !choices.includes(minutes));
  const rows = [choices.slice(0, 2), choices.slice(2, 4)];
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: space.md, paddingTop: space.sm }}>
      {rows.map((row) => (
        <View key={row[0]} style={[styles.minuteRow, { gap: space.md }]}>
          {row.map((choice) => {
            const selected = !custom && minutes === choice;
            return <PlayGridCard
              key={choice}
              label={t("coach_adaptation_minutes_unit")}
              art={<AppText tabularNums style={[styles.minuteValue, { color: selected ? palette.playSelectedInk : palette.main }]}>{choice}</AppText>}
              accessibilityLabel={`${choice} ${t("coach_adaptation_minutes_unit")}`}
              badge={
                choice === goalMinutes
                  ? t("coach_adaptation_minutes_badge")
                  : choice === rhythmMinutes
                    ? t("coach_adaptation_rhythm_badge")
                    : undefined
              }
              selected={selected}
              onSelect={() => {
                setCustom(false);
                onSelect(choice);
              }}
            />;
          })}
        </View>
      ))}
      <View style={styles.minuteRow}>
        <MinuteEntryCard
          label={t("coach_adaptation_minutes_custom_label")}
          unit={t("coach_adaptation_minutes_unit")}
          value={minutes}
          selected={custom}
          onChange={(value) => {
            setCustom(true);
            onSelect(value);
          }}
        />
      </View>
    </View>
  );
}

export function SubjectsStep({
  title,
  names,
  selected,
  suggested,
  onToggle,
}: {
  title: string;
  /** null while the exam taxonomy loads. */
  names: readonly string[] | null;
  selected: readonly string[];
  /** Lower-cased names Puhu suggested from the student's own mocks and notebook. */
  suggested: ReadonlySet<string>;
  onToggle: (name: string) => void;
}) {
  const t = useTranslations("plan");
  const { space } = useThemeTokens();
  if (!names) {
    return (
      <AppText variant="body" tone="secondary">
        {t("loading")}
      </AppText>
    );
  }
  return (
    <View accessibilityLabel={title} style={{ gap: space.sm }}>
      {names.map((name) => (
        <PlayOptionRow
          key={name}
          multiple
          label={name}
          sub={suggested.has(name.toLocaleLowerCase("tr-TR")) ? t("coach_adaptation_suggested") : undefined}
          selected={selected.includes(name)}
          onSelect={() => onToggle(name)}
        />
      ))}
    </View>
  );
}

export function NoteStep({ note, onChange }: { note: string; onChange: (note: string) => void }) {
  const t = useTranslations("plan");
  return (
    <TextField
      label={t("coach_adaptation_note_label")}
      hideLabel
      hint={t("coach_adaptation_note_hint", { count: note.length })}
      placeholder={t("coach_adaptation_note_placeholder")}
      multiline
      maxLength={PLAN_ADAPTATION_NOTE_MAX}
      value={note}
      onChangeText={(text) => onChange(text.slice(0, PLAN_ADAPTATION_NOTE_MAX))}
      style={styles.note}
    />
  );
}

const styles = StyleSheet.create({
  minuteRow: {
    flexDirection: "row",
  },
  minuteValue: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },
  note: {
    minHeight: 128,
    paddingTop: 12,
    textAlignVertical: "top",
  },
});
