import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { revertFailedChoice } from "@mentor/core";
import type { CoachMemoryFactDto } from "@mentor/types";
import { clearCoachMemories, deleteCoachMemory, listCoachMemories, updateCoachMemory } from "../../lib/coach-api.js";
import { MEMORY_OPTIONS, memoryEditValid } from "../../lib/coach-chat-state.js";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { SheetError } from "../settings/sheet-error.js";
import { AppText, Button, Chip, ConfirmDialog, Skeleton, TextField } from "../ui/index.js";
import { useOptimisticSave } from "./use-optimistic-save.js";

const QUERY_KEY = ["coach", "memories"];
const KNOWN_KEYS = new Set(["STUDY_TIME", "RESPONSE_PREFERENCE", "CHALLENGE_CATEGORY", "PRIORITY_SUBJECT"]);
const KNOWN_VALUES = new Set(Object.values(MEMORY_OPTIONS).flat());

type FactEdit = { id: string; value: string };

/** "Puhu'nun bildikleri": one row per saved fact; a tap opens it to correct or forget. */
export function CoachMemoryFacts() {
  const t = useTranslations("coach");
  const tPuhu = useTranslations("puhu");
  const { touchTargets } = useThemeTokens();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const facts = useQuery({ queryKey: QUERY_KEY, queryFn: listCoachMemories });
  const save = useOptimisticSave<CoachMemoryFactDto[], FactEdit>({
    queryKey: QUERY_KEY,
    save: ({ id, value }) => updateCoachMemory(id, { value }),
    apply: (list, { id, value }) => list.map((fact) => fact.id === id ? { ...fact, value } : fact),
    revert: (list, { id, value }, saved) => list.map((fact) => fact.id === id
      ? revertFailedChoice(fact, { value }, saved.find((item) => item.id === id) ?? fact) : fact),
  });
  // `null` forgets everything.
  const forget = useMutation({
    mutationFn: (id: string | null) => id === null ? clearCoachMemories() : deleteCoachMemory(id),
    onSuccess: (_, id) => {
      haptics.lightImpact();
      setOpenId(null);
      queryClient.setQueryData<CoachMemoryFactDto[]>(QUERY_KEY, (list) => id === null ? [] : list?.filter((fact) => fact.id !== id));
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: () => toast.show(tPuhu("memoryError")),
  });

  return <View>
    <View style={[styles.head, { minHeight: touchTargets.min }]}>
      <AppText accessibilityRole="header" style={styles.heading}>{t("memories_title")}</AppText>
      {facts.data?.length ? <TextAction label={tPuhu("memoryClearAll")} disabled={forget.isPending} onPress={() => setConfirmingClear(true)} /> : null}
    </View>
    {!facts.data
      ? facts.isFetching
        ? <View style={styles.bones}><Skeleton height={48} /><Skeleton height={48} /></View>
        : <SheetError message={t("memories_error")} onRetry={() => void facts.refetch()} />
      : facts.data.length === 0
        ? <AppText tone="secondary">{t("memories_empty")}</AppText>
        : facts.data.map((fact) => <FactRow key={fact.id} fact={fact} open={fact.id === openId}
            busy={forget.isPending && (forget.variables === fact.id || forget.variables === null)} saving={save.isPending}
            onToggle={() => { haptics.selection(); setOpenId(fact.id === openId ? null : fact.id); }}
            onPick={(value) => save.mutate({ id: fact.id, value })}
            onSave={(value) => save.mutate({ id: fact.id, value }, { onSuccess: () => setOpenId(null) })}
            onForget={() => forget.mutate(fact.id)} />)}
    <ConfirmDialog visible={confirmingClear} destructive title={tPuhu("memoryClearTitle")} message={tPuhu("memoryClearText")}
      confirmLabel={tPuhu("memoryClearConfirm")} cancelLabel={tPuhu("deleteNo")}
      onCancel={() => setConfirmingClear(false)}
      onConfirm={() => { setConfirmingClear(false); forget.mutate(null); }} />
  </View>;
}

function FactRow({ fact, open, busy, saving, onToggle, onPick, onSave, onForget }: {
  fact: CoachMemoryFactDto;
  open: boolean;
  busy: boolean;
  saving: boolean;
  onToggle: () => void;
  onPick: (value: string) => void;
  onSave: (value: string) => void;
  onForget: () => void;
}) {
  const t = useTranslations("coach");
  const tPuhu = useTranslations("puhu");
  const { palette, touchTargets } = useThemeTokens();
  const name = KNOWN_KEYS.has(fact.key) ? t(`memory_key_${fact.key}` as never) : fact.key;
  const valueName = (value: string) => KNOWN_VALUES.has(value) ? t(`memory_val_${value}` as never) : value;
  const options = MEMORY_OPTIONS[fact.key];
  return <View style={[styles.fact, { borderTopColor: palette.playLine, opacity: busy ? 0.4 : 1 }]}>
    <View style={styles.factHead}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${valueName(fact.value)}`}
        accessibilityState={{ expanded: open, busy, disabled: busy }} disabled={busy} onPress={onToggle}
        style={[styles.factButton, { minHeight: touchTargets.comfortable }]}>
        <AppText style={[styles.factName, open && styles.bold]}>{name}</AppText>
        {open ? null : <>
          <AppText style={[styles.factValue, { color: palette.playSelectedInk }]}>{valueName(fact.value)}</AppText>
          <AltArrowRightIcon size={16} color={palette.secondary} />
        </>}
      </Pressable>
      {open ? <TextAction label={tPuhu("memoryForget")} disabled={busy} onPress={onForget} /> : null}
    </View>
    {!open ? null : options ? <View style={styles.chips}>
      {options.map((option) => <Chip key={option} label={valueName(option)} selected={option === fact.value}
        onPress={() => { if (option !== fact.value && !busy) onPick(option); }} />)}
    </View> : <FreeText fact={fact} label={name} saving={saving} onSave={onSave} />}
  </View>;
}

function FreeText({ fact, label, saving, onSave }: {
  fact: CoachMemoryFactDto;
  label: string;
  saving: boolean;
  onSave: (value: string) => void;
}) {
  const tPuhu = useTranslations("puhu");
  const [value, setValue] = useState(fact.value);
  const trimmed = value.trim();
  return <View style={styles.freeText}>
    <TextField label={label} hideLabel value={value} onChangeText={setValue} maxLength={80} />
    <Button label={tPuhu("memorySave")} loading={saving} disabled={!memoryEditValid(fact.key, value) || trimmed === fact.value}
      onPress={() => onSave(trimmed)} />
  </View>;
}

function TextAction({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  const { touchTargets } = useThemeTokens();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={[styles.textAction, { minHeight: touchTargets.min, opacity: disabled ? 0.55 : 1 }]}>
    <AppText tone="danger" style={styles.textActionLabel}>{label}</AppText>
  </Pressable>;
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" },
  heading: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
  bones: { gap: 8 },
  fact: { borderTopWidth: StyleSheet.hairlineWidth },
  factHead: { flexDirection: "row", alignItems: "center" },
  factButton: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  factName: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  bold: { fontWeight: "700" },
  factValue: { flexShrink: 1, maxWidth: "60%", textAlign: "right", fontSize: 15, lineHeight: 20, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 12 },
  freeText: { gap: 8, paddingBottom: 12 },
  textAction: { justifyContent: "center", paddingLeft: 12 },
  textActionLabel: { fontSize: 14, lineHeight: 19, fontWeight: "700" },
});
