import { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AltArrowDownIcon } from "@solar-icons/react-native/linear/alt-arrow-down";
import { AltArrowUpIcon } from "@solar-icons/react-native/linear/alt-arrow-up";
import { ApiClientError } from "@mentor/api-client";
import { ExamType, NOTEBOOK_COVER_COLORS, NOTEBOOK_COVER_MATERIALS, NOTEBOOK_COVER_TITLE_MAX_LENGTH, type NotebookCoverStyle, type NotebookSummaryDto } from "@mentor/types";
import { fetchExamTaxonomy } from "../../lib/analysis-api.js";
import { notebookArt } from "../../lib/notebook-art.js";
import { createBook, updateBook } from "../../lib/notebook-api.js";
import { WOOD_TILE } from "../../lib/notebooks-view.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { FormSheet } from "../panel/primitives.js";
import { AppText, Button, Chip, TextField } from "../ui/index.js";
import { useDeskRoom } from "./desk-scene.js";
import { COVER_HEX, NotebookBook } from "./notebook-book.js";

/**
 * A subject notebook's name, subject and cover, with the cover drawn as it will lie on the desk.
 * `onCreated` names the new notebook before the list refreshes, so the desk can wait for it.
 */
export function NotebookCoverForm({ book, close, onCreated }: { book?: NotebookSummaryDto; close: () => void; onCreated?: (id: string) => void }) {
  const t = useTranslations("notebooks");
  const { user } = useAuth();
  const { locale } = useLocale();
  const { mode, palette, radii, space, touchTargets } = useThemeTokens();
  const room = useDeskRoom();
  const { width, fontScale } = useWindowDimensions();
  const client = useQueryClient();
  const exam = user?.examType ?? ExamType.YKS;
  const variant = user?.examVariant ?? null;
  const taxonomy = useQuery({ queryKey: ["exam-taxonomy", exam, variant, locale], queryFn: () => fetchExamTaxonomy(exam, variant) });
  const [name, setName] = useState(book?.title ?? "");
  const [cover, setCover] = useState<NotebookCoverStyle>(book?.cover ?? { color: "navy", material: "cloth" });
  const [subject, setSubject] = useState(book?.subjectRef ?? null);
  const [picking, setPicking] = useState(false);
  const scope = subject === (book?.subjectRef ?? null) && book ? {} : { subjectRef: subject, examId: subject ? taxonomy.data?.exam.id : null };
  const save = useMutation({
    mutationFn: () => book ? updateBook(book.id, { title: name.trim(), cover, ...scope }) : createBook({ title: name.trim(), cover, ...scope }),
    onSuccess: async (saved) => {
      if (!book) onCreated?.(saved.id);
      await client.invalidateQueries({ queryKey: ["notebook"] });
      close();
    },
  });
  // A notebook of another exam keeps its subject: this exam's list has no name for it.
  const otherExam = Boolean(book?.examId && taxonomy.data && book.examId !== taxonomy.data.exam.id);
  const subjectName = taxonomy.data?.subjects.find(item => item.slug === subject)?.name
    ?? (subject && subject === book?.subjectRef ? book.subjectName : null);
  const choose = (slug: string | null) => { setSubject(slug); setPicking(false); };
  const stacked = fontScale >= 1.3 || width < 350;
  const Arrow = picking ? AltArrowUpIcon : AltArrowDownIcon;
  return (
    <FormSheet visible title={t(book ? "edit" : "deskCreate")} closeLabel={t("close")} onClose={close} closeDisabled={save.isPending}
      footer={<Button label={t(book ? "save" : "create")} loading={save.isPending} disabled={!name.trim()} onPress={() => save.mutate()} />}>
      <View style={{ flexDirection: stacked ? "column" : "row", alignItems: stacked ? "stretch" : "center", gap: space.md }}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{ width: 132, height: 172, alignSelf: "center", alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: 18, backgroundColor: room.wood }}>
          <Image source={mode === "dark" ? notebookArt.wood.night : notebookArt.wood.day} contentFit="fill"
            style={{ position: "absolute", left: -30, top: -260, ...WOOD_TILE }} />
          <View style={{ transform: [{ perspective: 1300 }, { rotateX: "24deg" }, { rotateZ: "2deg" }] }}>
            <NotebookBook width={100} cover={cover} kind="CUSTOM" pageCount={book?.pageCount ?? 1} room={room}
              face={{ title: name.trim() || t("name"), meta: "", dueLabel: null, tabs: 0,
                tape: subject && subjectName ? { key: subject, name: subjectName } : null }} />
          </View>
        </View>
        <View style={{ flex: stacked ? undefined : 1, gap: space.sm }}>
          <TextField label={t("name")} placeholder={t("namePlaceholder")} value={name} onChangeText={setName} maxLength={NOTEBOOK_COVER_TITLE_MAX_LENGTH} />
          {otherExam ? null : (
            <View style={{ gap: space.xs }}>
              <AppText variant="caption" tone="secondary">{t("subjectOptional")}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={`${t("subject")}: ${subjectName ?? t("subjectNone")}`}
                accessibilityState={{ expanded: picking, disabled: !taxonomy.data }} disabled={!taxonomy.data} onPress={() => setPicking(open => !open)}
                style={{ minHeight: touchTargets.comfortable, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md,
                  borderWidth: 1, borderRadius: radii.inner, borderColor: palette.border, backgroundColor: palette.surface }}>
                <AppText numberOfLines={1} style={{ flex: 1 }}>{subjectName ?? t("subjectNone")}</AppText>
                <Arrow size={18} color={palette.secondary} />
              </Pressable>
            </View>
          )}
        </View>
      </View>
      {picking && taxonomy.data ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Chip label={t("subjectNone")} selected={!subject} onPress={() => choose(null)} />
          {taxonomy.data.subjects.map(item =>
            <Chip key={item.slug} label={item.name} selected={subject === item.slug} onPress={() => choose(item.slug)} />)}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <AppText variant="caption" tone="secondary">{t("color")}</AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("color")} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm }}>
          {NOTEBOOK_COVER_COLORS.map(color => {
            const on = cover.color === color;
            return (
              <Pressable key={color} accessibilityRole="radio" accessibilityLabel={t(color)} accessibilityState={{ checked: on }}
                onPress={() => setCover({ ...cover, color })}
                style={{ width: touchTargets.min, height: touchTargets.min, padding: on ? 3 : 4, borderRadius: 999, borderWidth: on ? 3 : 1,
                  borderColor: on ? palette.ctaPlayBg : palette.border }}>
                <View style={{ flex: 1, borderRadius: 999, backgroundColor: COVER_HEX[color] }} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <AppText variant="caption" tone="secondary">{t("material")}</AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {NOTEBOOK_COVER_MATERIALS.map(material =>
            <Chip key={material} label={t(material)} selected={cover.material === material} onPress={() => setCover({ ...cover, material })} />)}
        </View>
      </View>
      {save.isError ? <AppText accessibilityRole="alert" tone="danger">{save.error instanceof ApiClientError ? save.error.message : t("error")}</AppText> : null}
    </FormSheet>
  );
}
