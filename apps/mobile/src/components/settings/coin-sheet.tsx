import { useState, type ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ChatRoundDotsIcon } from "@solar-icons/react-native/bold/chat-round-dots";
import { Chart2Icon } from "@solar-icons/react-native/bold/chart-2";
import { ClipboardCheckIcon } from "@solar-icons/react-native/bold/clipboard-check";
import { NotebookIcon } from "@solar-icons/react-native/bold/notebook";
import { AltArrowRightIcon } from "@solar-icons/react-native/linear/alt-arrow-right";
import { useQuery } from "@tanstack/react-query";
import type { EconomyUseId } from "@mentor/types";
import { fetchEconomyBalance, fetchEconomyUses } from "../../lib/coaching-api.js";
import { formatCount, toUseRow, type UseRow } from "../../lib/economy-sheets.js";
import { useIsPremium } from "../../lib/premium.js";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { CoinsGlyph } from "../navigation/app-header.js";
import { FormSheet, LedgeButton } from "../panel/primitives.js";
import { AppText, PressableScale, Skeleton, SlidingTabs } from "../ui/index.js";
import { Bar, CoinHero } from "./coin-hero.js";
import { CoinHistory } from "./coin-history.js";
import { SheetError } from "./sheet-error.js";

const ICONS: Record<EconomyUseId, ComponentType<{ size: number; color: string }>> = {
  COACH_CHAT: ChatRoundDotsIcon,
  NOTEBOOK_SLOT: NotebookIcon,
  PLAN_PREVIEW: ClipboardCheckIcon,
  DEEP_ANALYSIS: Chart2Icon,
};
const ORDER: EconomyUseId[] = ["COACH_CHAT", "NOTEBOOK_SLOT", "PLAN_PREVIEW", "DEEP_ANALYSIS"];

/** "Coin ve XP": what the student has, what it opens, and where it came from. */
export function CoinSheet({ visible, onClose, onDismiss, onQuests }: {
  visible: boolean;
  onClose: () => void;
  /** iOS only: the sheet has finished closing, so the next modal may open. */
  onDismiss: () => void;
  onQuests: () => void;
}) {
  const t = useTranslations("earned");
  const premium = useIsPremium();
  const cta = t(premium ? "cta_xp" : "cta_coin");
  return (
    <FormSheet visible={visible} title={t("coin")} closeLabel={t("close")} onClose={onClose} onDismiss={onDismiss}
      footer={
        <LedgeButton accessibilityLabel={cta} onPress={onQuests}>
          {(ink) => <AppText style={[styles.cta, { color: ink }]}>{cta}</AppText>}
        </LedgeButton>
      }>
      <CoinBody premium={premium} onClose={onClose} />
    </FormSheet>
  );
}

function CoinBody({ premium, onClose }: { premium: boolean; onClose: () => void }) {
  const t = useTranslations("earned");
  const router = useRouter();
  const [tab, setTab] = useState<"open" | "history">("open");
  // Both requests answer null when they fail, so "no data and not fetching" is the error.
  const balance = useQuery({ queryKey: ["economy", "balance"], queryFn: fetchEconomyBalance });
  const uses = useQuery({ queryKey: ["economy", "uses"], queryFn: fetchEconomyUses });
  const rows = uses.data
    ? uses.data.items
        .map((item) => toUseRow(item, uses.data!.coinConfirmed))
        .sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))
    : null;

  const open = (id: EconomyUseId) => {
    onClose();
    if (id === "NOTEBOOK_SLOT") router.push("/(app)/notebooks" as never);
    else router.replace((id === "PLAN_PREVIEW" ? "/plan" : id === "DEEP_ANALYSIS" ? "/analysis" : "/coach") as never);
  };

  return (
    <>
      {balance.data ? <CoinHero balance={balance.data} premium={premium} />
        : balance.isFetching ? <Skeleton height={206} borderRadius={24} />
        : <SheetError message={t("hero_error")} onRetry={() => void balance.refetch()} />}
      <SlidingTabs value={tab} onChange={setTab} accessibilityLabel={t("coin")} items={[
        { id: "open", label: t(premium ? "tab_open_premium" : "tab_open") },
        { id: "history", label: t("tab_history") },
      ]} />
      {tab === "history" ? <CoinHistory />
        : rows ? (
          <View>
            {rows.map((row, index) => <UseRowView key={row.id} row={row} first={index === 0} onPress={() => open(row.id)} />)}
            {rows.some((row) => row.side === "price" || row.side === "short")
              ? <AppText variant="caption" tone="secondary" style={styles.note}>{t("use_note")}</AppText> : null}
          </View>
        )
        : uses.isFetching ? <View style={styles.skeletons}>{ORDER.map((id) => <Skeleton key={id} height={56} />)}</View>
        : <SheetError message={t("use_error")} onRetry={() => void uses.refetch()} />}
    </>
  );
}

function UseRowView({ row, first, onPress }: { row: UseRow; first: boolean; onPress: () => void }) {
  const t = useTranslations("earned");
  const { locale } = useLocale();
  const { palette } = useThemeTokens();
  const Icon = ICONS[row.id];
  const title = t(`use_${row.id}`);
  const line = t(row.line, { count: formatCount(row.count, locale) });
  const priced = row.side === "price" || row.side === "short";
  const pillInk = row.side === "price" ? palette.ctaPlayInk : palette.secondary;
  const end = priced ? t("use_price", { count: formatCount(row.cost, locale) }) : row.side === "open" ? t("use_open") : null;
  const label = [title, line, end].filter(Boolean).join(", ");
  const rowStyle = [styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: palette.playLine }];

  const content = (
    <>
      <View style={styles.well}><Icon size={26} color={palette.playSelectedInk} /></View>
      <View style={styles.text}>
        <AppText style={styles.title}>{title}</AppText>
        <View style={styles.lineRow}>
          {row.side === "short" ? <View style={styles.bar}><Bar ratio={row.progress} color={palette.ctaPlayBg} height={6} /></View> : null}
          <AppText style={[styles.line, styles.fill, { color: palette.secondary }]}>{line}</AppText>
        </View>
      </View>
      {priced ? (
        <View style={[styles.pill, { backgroundColor: row.side === "price" ? palette.ctaPlayBg : palette.playTrack }]}>
          <CoinsGlyph size={15} color={pillInk} />
          <AppText tabularNums style={[styles.price, { color: pillInk }]}>{formatCount(row.cost, locale)}</AppText>
        </View>
      ) : (
        <View style={styles.end}>
          {row.side === "open" ? <AppText style={[styles.line, styles.openLabel, { color: palette.success }]}>{end}</AppText> : null}
          {row.canOpen ? <AltArrowRightIcon size={18} color={palette.muted} /> : null}
        </View>
      )}
    </>
  );

  if (!row.canOpen) return <View accessible accessibilityLabel={label} style={rowStyle}>{content}</View>;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} haptic="selection" onPress={onPress} style={rowStyle}>
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  cta: { fontSize: 16, lineHeight: 22, fontWeight: "800" },
  note: { textAlign: "center", paddingTop: 8 },
  skeletons: { gap: 12 },
  row: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  well: { width: 28, alignItems: "center" },
  text: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontSize: 15, lineHeight: 20, fontWeight: "800" },
  lineRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  bar: { width: 92 },
  line: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  // Android drops the last word of a text that is as wide as itself.
  fill: { flex: 1 },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 7, paddingLeft: 10, paddingRight: 12, borderRadius: 99 },
  price: { fontSize: 14, lineHeight: 18, fontWeight: "800" },
  end: { flexDirection: "row", alignItems: "center", gap: 4 },
  openLabel: { fontWeight: "800" },
});
