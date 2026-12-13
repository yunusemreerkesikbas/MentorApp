import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import { MagnifierIcon } from "@solar-icons/react-native/linear/magnifier";
import { useQuery } from "@tanstack/react-query";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunitySearchResults, CommunitySearchSkeleton, communitySearchLabels } from "../../components/community/community-search-results.js";
import { CommunitySearchStart } from "../../components/community/community-search-start.js";
import { Pill } from "../../components/community/pill.js";
import { AppText, StateView } from "../../components/ui/index.js";
import { addCommunityRecentSearch, normalizeCommunityRecentSearches, type CommunitySearchGroup } from "../../lib/community-discovery.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { searchForum } from "../../lib/forum-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

const SEARCH_FILTERS = ["all", "zones", "threads", "questions", "tags", "people"] as const;

/** Toplulukta ara: the field on top, then recent searches and popular tags, or the results. */
export default function CommunitySearchScreen() {
  const { user } = useAuth();
  const historyKey = user ? "community.search.v1." + user.id : null;
  return <CommunitySearch key={historyKey ?? "anonymous"} historyKey={historyKey} />;
}

function CommunitySearch({ historyKey }: { historyKey: string | null }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, space, typeScale } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();

  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [queryText, setQueryText] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<CommunitySearchGroup>("all");
  const [recent, setRecent] = useState(() => readHistory(historyKey));
  const trimmed = queryText.trim();
  const searching = trimmed.length >= 2;
  const ready = searching && searchTerm === trimmed;

  useEffect(() => {
    const timeout = setTimeout(() => setSearchTerm(trimmed), 250);
    return () => clearTimeout(timeout);
  }, [trimmed]);

  const search = useQuery({
    queryKey: ["forum", "search", searchTerm],
    queryFn: ({ signal }) => searchForum(searchTerm, signal),
    enabled: ready,
    retry: false,
  });

  /** Kept once it leads somewhere or is sent from the keyboard, so half-typed words stay out of the list. */
  function remember() {
    if (searching) setRecent((current) => addCommunityRecentSearch(current, trimmed));
  }

  function clearQuery() {
    setQueryText("");
    input.current?.focus();
  }

  useEffect(() => {
    if (!historyKey) return;
    try {
      SecureStore.setItem(historyKey, JSON.stringify(recent));
    } catch {
      // Search still works when secure storage is unavailable.
    }
  }, [historyKey, recent]);

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <View style={[styles.bar, { paddingTop: insets.top, borderBottomColor: palette.border }]}>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("back_cta")} onPress={() => router.back()} style={styles.icon}>
            <AltArrowLeftIcon size={24} color={palette.main} strokeWidth={1.75} />
          </Pressable>
          <View style={[styles.field, { borderColor: palette.border }]}>
            <MagnifierIcon size={18} color={palette.muted} strokeWidth={2} />
            <TextInput ref={input} autoFocus accessibilityLabel={copy("search_dialog_title")} placeholder={copy("global_search_placeholder")}
              placeholderTextColor={palette.muted} value={queryText} onChangeText={setQueryText} onSubmitEditing={remember}
              returnKeyType="search" maxLength={120}
              style={[styles.input, { color: palette.main, fontSize: typeScale.body.fontSize, fontFamily: fontFamilyFor("600") }]} />
            {queryText ? (
              <Pressable accessibilityRole="button" accessibilityLabel={copy("search_clear_query")} onPress={clearQuery} style={styles.clear}>
                <CloseCircleIcon size={20} color={palette.muted} />
              </Pressable>
            ) : null}
          </View>
        </View>
        {searching ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.pills}>
            {SEARCH_FILTERS.map((key) => (
              <Pill key={key} role="radio" label={copy(key === "all" ? "search_filter_all" : communitySearchLabels[key])}
                selected={filter === key} onPress={() => setFilter(key)} />
            ))}
          </ScrollView>
        ) : null}
      </View>

      <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}>
        {!trimmed ? <CommunitySearchStart recent={recent} onSearch={setQueryText} onClear={() => setRecent([])} />
          : !searching ? <AppText tone="secondary" style={styles.hint}>{t("search_min_characters")}</AppText>
          : !ready || search.isLoading || (search.isError && search.isFetching) ? <CommunitySearchSkeleton />
          : search.isError ? (
            <View style={{ padding: space.lg }}>
              <StateView tone="error" title={copy("search_error")} body=""
                actionLabel={copy("search_retry")} onAction={() => void search.refetch()} />
            </View>
          )
          : search.data ? (
            <CommunitySearchResults data={search.data} filter={filter} onOpened={remember} onShowAll={() => setFilter("all")} />
          )
          : null}
      </ScrollView>
    </View>
  );
}

function readHistory(key: string | null): string[] {
  if (!key) return [];
  try {
    const stored = SecureStore.getItem(key);
    return stored ? normalizeCommunityRecentSearches(JSON.parse(stored)) : [];
  } catch {
    return [];
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", paddingLeft: 4, paddingRight: 12 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  field: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 14, borderWidth: 1, borderRadius: 22 },
  /** 42 inside the field's border, so the field keeps its 44 when the button appears. */
  clear: { width: 44, height: 42, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, minHeight: 42, paddingVertical: 0 },
  pills: { gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  hint: { padding: 16 },
});
