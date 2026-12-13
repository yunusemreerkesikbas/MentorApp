import { useState } from "react";
import { Pressable, View } from "react-native";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import { AltArrowUpIcon } from "@solar-icons/react-native/linear/alt-arrow-up";
import { CheckIcon } from "@solar-icons/react-native/linear/check";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText } from "../ui/index.js";
import type { NotebookTaxonomy } from "./use-notebook-taxonomy.js";

/** One choice of a list where only one counts. `open` heads the finer choices under it, one of which is the one that counts. */
export function RadioRow({ label, selected, open, indent, onPress }: { label: string; selected: boolean; open?: boolean; indent?: boolean; onPress: () => void }) {
  const { palette, radii, space, touchTargets } = useThemeTokens();
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected, expanded: open }} onPress={onPress}
      style={({ pressed }) => ({ minHeight: touchTargets.comfortable, flexDirection: "row", alignItems: "center", gap: space.sm, marginLeft: indent ? space.lg : 0,
        paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radii.inner, backgroundColor: selected ? palette.playSelected : pressed ? palette.surfaceAlt : "transparent" })}>
      <AppText style={{ flex: 1, fontSize: 15, fontWeight: selected || open ? "800" : "600", color: selected ? palette.playSelectedInk : palette.main }}>{label}</AppText>
      {selected ? <CheckIcon size={20} color={palette.playSelectedInk} /> : null}
    </Pressable>
  );
}

/** Subjects, with the topics of the chosen one opened under it. Choosing a subject is already an answer; a topic makes it finer. */
export function TopicPicker({ taxonomy: { subjects, topics }, subject, topic, noSubject, noTopic, onPick, onDone }: {
  taxonomy: Pick<NotebookTaxonomy, "subjects" | "topics">; subject: string | null; topic: string | null;
  /** What leaving the subject or the topic open is called here. */
  noSubject: string; noTopic: string;
  onPick: (subject: string | null, topic: string | null) => void; onDone: () => void;
}) {
  const t = useTranslations("notebooks");
  const pick = (nextSubject: string | null, nextTopic: string | null) => { onPick(nextSubject, nextTopic); onDone(); };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("addTopic")}>
      <RadioRow label={noSubject} selected={!subject} onPress={() => pick(null, null)} />
      {subjects.map(item => {
        const own = topics.filter(each => each.subjectSlug === item.slug);
        const chosen = subject === item.slug;
        return (
          <View key={item.slug}>
            <RadioRow label={item.name} selected={chosen && !own.length} open={own.length ? chosen : undefined} onPress={() => own.length && !chosen ? onPick(item.slug, null) : pick(item.slug, chosen ? topic : null)} />
            {chosen && own.length ? <>
              <RadioRow indent label={noTopic} selected={!topic} onPress={() => pick(item.slug, null)} />
              {own.map(each => <RadioRow key={each.slug} indent label={each.name} selected={topic === each.slug} onPress={() => pick(item.slug, each.slug)} />)}
            </> : null}
          </View>
        );
      })}
    </View>
  );
}

/** "Ders ve konu" of a form: one line that opens the choices under it. Nothing to choose from, nothing shown. */
export function TopicField({ taxonomy, subject, topic, onPick }: {
  taxonomy: Pick<NotebookTaxonomy, "subjects" | "topics">; subject: string | null; topic: string | null;
  onPick: (subject: string | null, topic: string | null) => void;
}) {
  const t = useTranslations("notebooks");
  const { palette, radii, space } = useThemeTokens();
  const [open, setOpen] = useState(false);
  if (!taxonomy.subjects.length) return null;
  const names = [taxonomy.subjects.find(item => item.slug === subject)?.name, taxonomy.topics.find(item => item.slug === topic && item.subjectSlug === subject)?.name].filter(Boolean).join(" · ");
  const Arrow = open ? AltArrowUpIcon : AltArrowDownIcon;
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" tone="secondary">{t("addTopic")}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t("addTopic")}: ${names || t("addTopicPick")}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
        style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radii.inner, borderWidth: 1.5,
          borderColor: open ? palette.ctaPlayBg : palette.border, backgroundColor: palette.surface }}>
        <AppText tone={names ? "main" : "secondary"} style={{ flex: 1, fontSize: 15, fontWeight: names ? "700" : "600" }}>{names || t("addTopicPick")}</AppText>
        <Arrow size={18} color={palette.secondary} />
      </Pressable>
      {open ? <TopicPicker taxonomy={taxonomy} subject={subject} topic={topic} noSubject={t("addTopicNone")} noTopic={t("addTopicOnly")} onPick={onPick} onDone={() => setOpen(false)} /> : null}
    </View>
  );
}
