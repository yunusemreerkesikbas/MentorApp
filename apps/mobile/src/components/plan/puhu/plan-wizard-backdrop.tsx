import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { blobs, colors, colorsDark } from "@mentor/ui/tokens";
import { useThemeTokens } from "../../../providers/theme-provider.js";

/** The web onboarding canvas has two faint glows that fade from opposite corners. */
export function PlanWizardBackdrop() {
  const { mode } = useThemeTokens();
  const { width, height } = useWindowDimensions();
  const diagonal = Math.hypot(width, height);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: mode === "dark" ? colorsDark.bg : colors.bg }]}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <RadialGradient id="planWizardPink" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={blobs.pink} stopOpacity={0.08} />
            <Stop offset="1" stopColor={blobs.pink} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="planWizardBlue" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={blobs.blue} stopOpacity={0.09} />
            <Stop offset="1" stopColor={blobs.blue} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={0} cy={0} r={diagonal * 0.34} fill="url(#planWizardPink)" />
        <Circle cx={width} cy={height} r={diagonal * 0.38} fill="url(#planWizardBlue)" />
      </Svg>
    </View>
  );
}
