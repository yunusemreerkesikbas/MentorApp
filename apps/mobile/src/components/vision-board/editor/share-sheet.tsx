import { useRef, useState, type ComponentRef } from "react";
import { PixelRatio, Pressable, useWindowDimensions, View } from "react-native";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { CloseCircleIcon } from "@solar-icons/react-native/linear/close-circle";
import type { VisionBoardDoc } from "@mentor/types";
import { useAppAvailability } from "../../../providers/availability-provider.js";
import { useTranslations } from "../../../providers/i18n-provider.js";
import { useThemeTokens } from "../../../providers/theme-provider.js";
import { useToast } from "../../../providers/toast-provider.js";
import { DraggableSheet } from "../../ui/draggable-sheet.js";
import { AppText, Button } from "../../ui/index.js";
import { BoardShare } from "../board-share.js";
import { BoardStage, type BoardStageStatus } from "../board-stage.js";
import { Wallpaper, WallpaperPreview } from "./wallpaper-preview.js";

type Format = "board" | "wallpaper";
const OUTPUT = { board: 2400, wallpaper: { width: 1170, height: 2532 } } as const;
/** The preview box never changes height, so switching formats never moves the buttons. */
const PREVIEW_HEIGHT = 280;

/** "Paylaş": the board or the wallpaper as an image for any app, or a post in a community room. */
export function ShareSheet({ doc, onClose }: { doc: VisionBoardDoc; onClose: () => void }) {
  const t = useTranslations("visionBoard");
  const toast = useToast();
  const { availability } = useAppAvailability();
  const { palette, radii, space } = useThemeTokens();
  const { width: windowWidth } = useWindowDimensions();
  const [format, setFormat] = useState<Format>("board");
  const [community, setCommunity] = useState(false);
  const [status, setStatus] = useState<BoardStageStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const busy = useRef(false);
  const capture = useRef<ComponentRef<typeof View> | null>(null);
  const captureSize = useRef({ width: 1, height: 1 });

  function pick(next: Format) {
    if (next === format) return;
    setStatus("loading");
    setFormat(next);
  }

  async function shareImage() {
    if (!capture.current || status !== "ready" || busy.current) return;
    busy.current = true;
    setSharing(true);
    try {
      if (!(await Sharing.isAvailableAsync())) return toast.show(t("shareFailed"));
      const { width, height } = captureSize.current;
      const size = format === "wallpaper" ? OUTPUT.wallpaper
        : { width: OUTPUT.board, height: Math.round(OUTPUT.board * height / width) };
      // The receiving app may read the PNG after the chooser closes, so the cache file stays.
      const uri = await captureRef(capture.current, { format: "png", result: "tmpfile", ...size });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: t("shareTitle") });
    } catch {
      toast.show(t("shareFailed"));
    } finally {
      busy.current = false;
      setSharing(false);
    }
  }

  // Captured off screen at the output's own pixel size: the small preview, scaled up, would blur.
  const captureWidth = (format === "wallpaper" ? OUTPUT.wallpaper.width : OUTPUT.board) / PixelRatio.get();
  const header = <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.lg, paddingBottom: space.sm }}>
    <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{t(community ? "shareRoom" : "shareTitle")}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={t("close")} onPress={onClose} hitSlop={8}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      <CloseCircleIcon size={26} color={palette.secondary} />
    </Pressable>
  </View>;

  return <DraggableSheet visible onClose={onClose} closeLabel={t("close")} closeDisabled={sharing}
    avoidKeyboard scrollable header={header}
    bodyContentStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.md }}>
    {community ? <BoardShare doc={doc} onClose={() => setCommunity(false)} onPosted={onClose} /> : <>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", padding: 4, borderRadius: radii.pill, backgroundColor: palette.surfaceAlt }}>
        {(["board", "wallpaper"] as const).map(option => {
          const checked = format === option;
          return <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked }} onPress={() => pick(option)}
            style={{
              flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radii.pill,
              backgroundColor: checked ? palette.surface : "transparent",
              boxShadow: checked ? "0px 1px 4px rgba(15, 23, 42, 0.12)" : undefined,
            }}>
            <AppText variant="cardTitle" tone={checked ? "main" : "secondary"}>
              {t(option === "board" ? "formatBoard" : "formatWallpaper")}
            </AppText>
          </Pressable>;
        })}
      </View>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
        style={{ height: PREVIEW_HEIGHT, alignItems: "center", justifyContent: "center" }}>
        {format === "board"
          ? <View style={{ width: "100%", maxWidth: PREVIEW_HEIGHT * 1.4 }}><BoardStage doc={doc} /></View>
          : <WallpaperPreview doc={doc} height={PREVIEW_HEIGHT} />}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
        style={{ position: "absolute", left: windowWidth * 2, top: 0 }}>
        <View key={`${format}:${attempt}`} ref={capture} collapsable={false} style={{ width: captureWidth }}
          onLayout={event => { captureSize.current = event.nativeEvent.layout; }}>
          {format === "board"
            ? <BoardStage doc={doc} onStatusChange={setStatus} />
            : <Wallpaper doc={doc} width={captureWidth} onStatusChange={setStatus} />}
        </View>
      </View>
      {status === "unavailable" && <>
        <AppText tone="danger" accessibilityLiveRegion="polite">{t("shareUnavailable")}</AppText>
        <Button label={t("retry")} variant="secondary" onPress={() => { setStatus("loading"); setAttempt(n => n + 1); }} />
      </>}
      <Button label={t("shareImage")} loading={sharing || status === "loading"} disabled={sharing || status !== "ready"}
        onPress={() => void shareImage()} />
      <AppText variant="caption" tone="secondary" style={{ textAlign: "center" }}>{t("shareImageHint")}</AppText>
      {availability?.forum && <Button label={t("shareRoom")} variant="secondary" disabled={sharing} onPress={() => setCommunity(true)} />}
    </>}
  </DraggableSheet>;
}
