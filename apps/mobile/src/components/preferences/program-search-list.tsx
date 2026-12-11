import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, View, type ListRenderItemInfo } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ApiClientError } from "@mentor/api-client";
import { YKS_SCORE_TYPES, type ProgramCatalogSearchItemDto, type YksScoreType } from "@mentor/types";
import { useLocale, useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { searchYksPrograms } from "../../lib/preference-api.js";
import { nextProgramPage } from "../../lib/preference-view.js";
import { AppText, Button, Card, Chip, Skeleton, StateView, TextField } from "../ui/index.js";
import { PreferenceSource } from "./preference-source.js";

const PAGE_SIZE = 20;
const SEARCH_DELAY_MS = 350;
const EMPTY_PROGRAMS: ProgramCatalogSearchItemDto[] = [];
const programKey = (program: ProgramCatalogSearchItemDto) => program.code;

export function ProgramSearchList({ selectedCodes, canAdd = true, additionsPaused = false, onAdd }: {
  selectedCodes?: ReadonlySet<string>;
  canAdd?: boolean;
  additionsPaused?: boolean;
  onAdd?: (program: ProgramCatalogSearchItemDto) => void;
}) {
  const { locale } = useLocale();
  const t = useTranslations("preference");
  const common = useTranslations("common");
  const { space } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [queryText, setQueryText] = useState("");
  const [type, setType] = useState<YksScoreType>();
  const trimmed = text.trim();
  const ready = trimmed.length >= 2 && trimmed === queryText;

  useEffect(() => {
    const timer = setTimeout(() => setQueryText(trimmed), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const search = useInfiniteQuery({
    queryKey: ["yks-program-search", locale, queryText, type],
    queryFn: ({ pageParam, signal }) => searchYksPrograms({ q: queryText, scoreType: type, page: pageParam, pageSize: PAGE_SIZE }, signal),
    enabled: ready,
    initialPageParam: 1,
    getNextPageParam: nextProgramPage,
  });
  const pages = ready ? search.data?.pages : undefined;
  const firstPage = pages?.[0];
  const lastPage = pages?.at(-1);
  const programs = useMemo(() => pages?.flatMap(({ items }) => items) ?? EMPTY_PROGRAMS, [pages]);
  const renderProgram = useCallback(({ item }: ListRenderItemInfo<ProgramCatalogSearchItemDto>) => {
    const selected = selectedCodes?.has(item.code) ?? false;
    return (
      <ProgramCard item={item} selected={selected} canAdd={canAdd && !additionsPaused}
        onAdd={onAdd ? () => onAdd(item) : undefined} />
    );
  }, [selectedCodes, canAdd, additionsPaused, onAdd]);

  return (
    <FlatList
      keyboardShouldPersistTaps="handled"
      data={programs}
      keyExtractor={programKey}
      renderItem={renderProgram}
      contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xl, gap: space.md }}
      ListHeaderComponent={
        <View style={{ gap: space.md }}>
          <TextField label={t("searchLabel")} placeholder={t("searchPlaceholder")} value={text}
            autoCorrect={false} autoCapitalize="none" returnKeyType="search" maxLength={100}
            onChangeText={setText} onSubmitEditing={() => setQueryText(trimmed)} />
          <AppText variant="caption" tone="secondary">{t("scoreType")}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Chip label={t("allTypes")} selected={!type} onPress={() => setType(undefined)} />
            {YKS_SCORE_TYPES.map((score) => <Chip key={score} label={score} selected={score === type} onPress={() => setType(score)} />)}
          </View>
          {!canAdd && onAdd ? <AppText tone="secondary">{t("listFull")}</AppText> : null}
          {firstPage ? <AppText variant="caption" tone="secondary">{t("resultCount", {
            count: firstPage.total.toLocaleString(locale),
          })}</AppText> : null}
          {ready && search.isError ? <StateView title={t("searchError")} tone="error"
            body={search.error instanceof ApiClientError ? search.error.body.message : common("offline_banner")}
            actionLabel={common("retry")} onAction={() => {
              if (search.isFetchNextPageError) void search.fetchNextPage();
              else void search.refetch();
            }} /> : null}
        </View>
      }
      ListEmptyComponent={trimmed.length < 2
        ? <AppText tone="secondary">{t("searchHint")}</AppText>
        : !ready || search.isPending
          ? <View style={{ gap: space.md }}><Skeleton height={136} /><Skeleton height={136} /></View>
          : !search.isError ? <AppText tone="secondary">{t("empty")}</AppText> : undefined}
      ListFooterComponent={lastPage ? <View style={{ gap: space.md }}>
        {search.hasNextPage && !search.isFetchNextPageError ? <Button label={t("more")} variant="secondary"
          loading={search.isFetchingNextPage} disabled={search.isFetching} onPress={() => void search.fetchNextPage()} /> : null}
        <PreferenceSource dataset={lastPage.dataset} />
      </View> : undefined}
    />
  );
}

function ProgramCard({ item, selected, canAdd, onAdd }: {
  item: ProgramCatalogSearchItemDto;
  selected: boolean;
  canAdd: boolean;
  onAdd?: () => void;
}) {
  const t = useTranslations("preference");
  const { locale } = useLocale();
  const { space } = useThemeTokens();
  return (
    <Card style={{ gap: space.xs }}>
      <AppText variant="cardTitle">{item.name}</AppText>
      <AppText tone="secondary">{item.universityName} · {item.cityName}</AppText>
      {item.faculty ? <AppText variant="caption" tone="secondary">{item.faculty}</AppText> : null}
      <AppText variant="caption" tone="secondary">{t("programMeta", {
        level: t(item.level), score: item.scoreType, code: item.code,
      })}</AppText>
      <AppText variant="caption" tone="secondary">{t("cutoff", {
        year: item.placementYear, value: item.successRank?.toLocaleString(locale) ?? t("noRank"),
      })}</AppText>
      <AppText variant="caption" tone="secondary">{t("quota", {
        year: item.guideYear, value: item.quota.toLocaleString(locale),
      })}</AppText>
      {onAdd ? <Button variant="secondary" style={{ marginTop: space.sm }} disabled={!canAdd || selected}
        label={t(selected ? "added" : "add")} onPress={onAdd} /> : null}
    </Card>
  );
}
