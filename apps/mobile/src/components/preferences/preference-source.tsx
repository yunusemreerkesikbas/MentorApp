import { Alert, Linking } from "react-native";
import type { ProgramCatalogDatasetDto } from "@mentor/types";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useThemeTokens } from "../../providers/theme-provider.js";
import { AppText, Button, Card } from "../ui/index.js";

export function PreferenceSource({ dataset }: { dataset: ProgramCatalogDatasetDto }) {
  const t = useTranslations("preference");
  const { space } = useThemeTokens();
  return (
    <Card variant="alt" style={{ gap: space.sm }}>
      <AppText variant="caption" tone="secondary">{dataset.source}</AppText>
      <Button label={t("officialSource")} variant="secondary" onPress={() => {
        void Linking.openURL(dataset.sourceUrl).catch(() => Alert.alert(t("sourceError")));
      }} />
    </Card>
  );
}
