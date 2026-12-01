import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MentorshipStackBar } from "../mentorship/coach-identity-badges.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button } from "../ui/index.js";

export function NotebookFrame({ title, onBack, children, scroll = true, toolbar, footer }: {
  title: string; onBack: () => void; children: ReactNode; scroll?: boolean; toolbar?: ReactNode;
  /** Pinned under the page, outside the scroll: the book's pager. */
  footer?: ReactNode;
}) {
  const { palette, space } = useThemeTokens();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: palette.bg }}>
    <MentorshipStackBar title={title} onBack={onBack} />
    {toolbar && <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>{toolbar}</View>}
    <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={scroll} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: (footer ? 0 : insets.bottom) + space.lg }}>
      {children}
    </ScrollView>
    {footer ? <View style={{ paddingBottom: insets.bottom }}>{footer}</View> : null}
  </View>;
}
export function NotebookError({ retry }: { retry: () => void }) {
  const t = useTranslations("notebooks");
  return <><AppText tone="danger">{t("error")}</AppText><Button label={t("retry")} onPress={retry} /></>;
}
