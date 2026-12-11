import { Pressable } from "react-native";
import { CopyIcon } from "@solar-icons/react-native/linear/copy";
import { setStringAsync } from "expo-clipboard";
import { copyCoachReply } from "../../lib/copy-coach-reply.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { useToast } from "../../providers/toast-provider.js";
import { useTranslations } from "../../providers/i18n-provider.js";

export function CoachCopyReplyButton({ text }: { text: string }) {
  const t = useTranslations("puhu");
  const toast = useToast();
  const { palette, touchTargets } = useThemeTokens();

  if (!text.trim()) return null;

  async function copy() {
    const copied = await copyCoachReply(text, setStringAsync);
    toast.show(t(copied ? "copied" : "copyError"));
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("copyReply")}
      style={{ minWidth: touchTargets.min, minHeight: touchTargets.min, alignItems: "center", justifyContent: "center" }}
      onPress={() => void copy()}
    >
      <CopyIcon size={18} color={palette.muted} />
    </Pressable>
  );
}
