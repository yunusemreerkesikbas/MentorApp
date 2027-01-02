import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { haptics } from "../../lib/haptics.js";
import { savedChoices } from "../../lib/saved-choices.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useToast } from "../../providers/toast-provider.js";

/** `savedChoices` with a tap's haptic and the message for a failed save. */
export function useOptimisticSave<Data, Patch>(options: {
  queryKey: QueryKey;
  save: (patch: Patch) => Promise<Patch>;
  apply: (data: Data, patch: Patch) => Data;
}) {
  const queryClient = useQueryClient();
  const t = useTranslations("coach");
  const toast = useToast();
  const choices = savedChoices<Data, Patch>(queryClient, { ...options, onFail: () => toast.show(t("calibration_error")) });
  return useMutation({
    ...choices,
    onMutate: (patch: Patch) => {
      haptics.selection();
      return choices.onMutate(patch);
    },
  });
}
