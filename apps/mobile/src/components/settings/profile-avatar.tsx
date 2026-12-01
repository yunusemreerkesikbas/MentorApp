import { useState } from "react";
import { Image } from "expo-image";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { cardShadow, mixHex } from "../../lib/layout.js";
import { useThemeTokens } from "../../providers/theme-provider.js";

export const PROFILE_AVATAR_SIZE = 112;
const AVATAR_FRAME = 5;

/** The web profile's framed photograph and head-and-shoulders fallback. */
export function ProfileAvatar({ uri, size = PROFILE_AVATAR_SIZE }: { uri?: string | null; size?: number }) {
  const { mode, palette, radii } = useThemeTokens();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const backgroundColor = mode === "light" ? palette.playTrack : palette.surfaceAlt;
  const silhouette = mixHex(palette.secondary, backgroundColor, 0.38);

  return (
    <View style={[cardShadow, {
      padding: AVATAR_FRAME - 1, borderWidth: 1, borderRadius: radii.pill,
      backgroundColor: palette.surface, borderColor: mixHex(palette.main, palette.surface, 0.2),
    }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ width: size, height: size, borderRadius: radii.pill, overflow: "hidden", backgroundColor }}>
        {uri && uri !== failedUri ? (
          <Image source={{ uri }} contentFit="cover" accessible={false} onError={() => setFailedUri(uri)}
            style={{ width: "100%", height: "100%" }} />
        ) : (
          <Svg width="100%" height="100%" viewBox="0 0 100 100" accessible={false}>
            <Circle cx="50" cy="39" r="21" fill={silhouette} />
            <Circle cx="50" cy="98" r="32" fill={silhouette} />
          </Svg>
        )}
      </View>
    </View>
  );
}
