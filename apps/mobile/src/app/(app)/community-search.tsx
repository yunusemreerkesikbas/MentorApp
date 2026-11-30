import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AltArrowLeftIcon } from "@solar-icons/react-native/linear/alt-arrow-left";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import { MagnifierIcon } from "@solar-icons/react-native/linear/magnifier";
import { useQuery } from "@tanstack/react-query";
import { useCommunityCopy } from "../../components/community/community-copy.js";
import { CommunitySearchResults, communitySearchLabels } from "../../components/community/community-search-results.js";
import { CommunitySearchSkeleton, CommunitySearchStart } from "../../components/community/community-search-start.js";
import { AppText, Chip, StateView } from "../../components/ui/index.js";
import { addCommunityRecentSearch, normalizeCommunityRecentSearches, type CommunitySearchGroup } from "../../lib/community-discovery.js";
import { fontFamilyFor } from "../../lib/fonts.js";
import { searchForum } from "../../lib/forum-api.js";
import { useAuth } from "../../providers/auth-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

const SEARCH_FILTERS = ["all", "zones", "threads", "questions", "tags", "people"] as const;

export default function CommunitySearchScreen() {
  const { user } = useAuth();
  const historyKey = user ? "community.search.v1." + user.id : null;
  return <CommunitySearch key={historyKey ?? "anonymous"} historyKey={historyKey} />;
}

function CommunitySearch({ historyKey }: { historyKey: string | null }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { palette, radii, space, touchTargets, typeScale } = useThemeTokens();
  const t = useTranslations("community");
  const copy = useCommunityCopy();

  const [queryText, setQueryText] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<CommunitySearchGroup>("all");
  const [recent, setRecent] = useState(() => readHistory(historyKey));
  const trimmed = queryText.trim();
  const ready = trimmed.length >= 2 && searchTerm === trimmed;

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

  useEffect(() => {
    if (!ready || !search.isSuccess) return;
    setRecent((current) => addCommunityRecentSearch(current, searchTerm));
  }, [ready, search.isSuccess, searchTerm]);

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
      <View style={[styles.topChrome, {
        paddingTop: insets.top, backgroundColor: palette.surface, borderBottomColor: palette.playLine,
      }]}>
        <View style={styles.navBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("back_cta")} onPress={() => router.back()}
            style={[styles.icon, { width: touchTargets.min, height: touchTargets.min }]}>
            <AltArrowLeftIcon size={22} color={palette.main} />
          </Pressable>
          <AppText accessibilityRole="header" variant="sectionHeading" style={styles.navTitle}>{copy("search_dialog_title")}</AppText>
          <View style={{ width: touchTargets.min }} />
        </View>

        <View style={[styles.searchField, {
          marginHorizontal: space.md, backgroundColor: palette.surfaceAlt, borderColor: palette.border,
          borderRadius: radii.inner, minHeight: touchTargets.min,
        }]}>
          <MagnifierIcon size={18} color={palette.muted} />
          <TextInput autoFocus accessibilityLabel={copy("global_search_placeholder")} placeholder={copy("global_search_placeholder")}
            placeholderTextColor={palette.muted} value={queryText} onChangeText={setQueryText}
            returnKeyType="search" maxLength={120}
            style={[styles.input, {
              color: palette.main, fontSize: typeScale.body.fontSize, fontFamily: fontFamilyFor(typeScale.body.fontWeight),
            }]} />
          {queryText ? (
            <Pressable accessibilityRole="button" accessibilityLabel={copy("search_clear_query")} onPress={() => setQueryText("")}
              style={[styles.icon, { width: touchTargets.min, height: touchTargets.min }]}>
              <CloseCircleIcon size={18} color={palette.muted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.md }}>
          {SEARCH_FILTERS.map((key) => (
            <Chip key={key} label={key === "all" ? copy("search_filter_all") : copy(communitySearchLabels[key])}
              selected={filter === key} onPress={() => setFilter(key)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{
        padding: space.md, paddingBottom: insets.bottom + space.lg, gap: space.md,
      }}>
        {!trimmed ? <CommunitySearchStart recent={recent} onSearch={setQueryText} onClear={() => setRecent([])} />
          : trimmed.length < 2 ? <AppText tone="secondary">{t("search_min_characters")}</AppText>
          : !ready || search.isLoading || (search.isError && search.isFetching) ? <CommunitySearchSkeleton label={copy("search_loading")} />
          : search.isError ? <StateView tone="error" title={copy("search_error")} body=""
            actionLabel={copy("search_retry")} onAction={() => void search.refetch()} />
          : search.data ? <CommunitySearchResults data={search.data} filter={filter} />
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
  topChrome: { borderBottomWidth: StyleSheet.hairlineWidth, gap: 8, paddingBottom: 8 },
  navBar: { minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 8 },
  icon: { alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, textAlign: "center" },
  searchField: { borderWidth: 1, paddingLeft: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, paddingVertical: 8 },
});
