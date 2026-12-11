import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchVision } from "../../../lib/coaching-api.js";
import { BoardEditorScreen } from "../../../components/vision-board/editor/board-editor-screen.js";
import { VisionScreen } from "../../../components/vision-board/screen.js";
import { AppText, Button, Skeleton } from "../../../components/ui/index.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";

export default function VisionCollage() {
  const t = useTranslations("visionBoard");
  const router = useRouter();
  const { space } = useThemeTokens();
  const query = useQuery({ queryKey: ["coaching", "vision"], queryFn: fetchVision });
  // The editor owns the whole screen (its own top bar, a fixed board); the rest stays a page.
  if (query.data) return <BoardEditorScreen vision={query.data} />;
  return <VisionScreen title={t("editor")}>
    {query.isPending ? <Skeleton height={120} /> : query.isError && query.data === undefined ? <Button label={t("retry")} onPress={() => void query.refetch()} /> :
      (
        // Web `vision.board.no_goal_*`: a centred empty state that sends the student to the map.
        <View style={{ alignItems: "center", gap: space.md, paddingTop: space.xl, paddingHorizontal: space.md }}>
          <AppText variant="sectionHeading" accessibilityRole="header" style={{ textAlign: "center" }}>{t("noGoalTitle")}</AppText>
          <AppText tone="secondary" style={{ textAlign: "center" }}>{t("noGoalBody")}</AppText>
          <Button label={t("noGoalCta")} style={{ alignSelf: "center", paddingHorizontal: space.xl }}
            onPress={() => router.replace("/(app)/vision-board")} />
        </View>
      )}
  </VisionScreen>;
}
