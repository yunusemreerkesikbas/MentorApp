import { useRef } from "react";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { haptics } from "../../lib/haptics.js";
import { useTranslations } from "../../providers/i18n-provider.js";
import { useToast } from "../../providers/toast-provider.js";

/**
 * Saves a choice the moment it is tapped: the cache shows it at once, quick taps are sent one after
 * another, and a failed one goes back to what the server last had without undoing a later tap.
 */
export function useOptimisticSave<Data, Patch>({ queryKey, save, apply, revert }: {
  queryKey: QueryKey;
  save: (patch: Patch) => Promise<unknown>;
  apply: (data: Data, patch: Patch) => Data;
  revert: (data: Data, patch: Patch, saved: Data) => Data;
}) {
  const queryClient = useQueryClient();
  const t = useTranslations("coach");
  const toast = useToast();
  const saved = useRef<Data | undefined>(undefined);
  const mutationKey = [...queryKey, "save"];
  const isLast = () => queryClient.isMutating({ mutationKey }) === 1;
  return useMutation({
    mutationKey,
    scope: { id: mutationKey.join("-") },
    mutationFn: save,
    onMutate: async (patch: Patch) => {
      haptics.selection();
      const nothingElseSaving = isLast();
      // First, because cancelling a running fetch also puts its old data back.
      await queryClient.cancelQueries({ queryKey });
      if (nothingElseSaving) saved.current = queryClient.getQueryData<Data>(queryKey);
      queryClient.setQueryData<Data>(queryKey, (data) => data && apply(data, patch));
    },
    onSuccess: (_, patch) => {
      if (saved.current) saved.current = apply(saved.current, patch);
    },
    onError: (_, patch) => {
      const before = saved.current;
      if (before) queryClient.setQueryData<Data>(queryKey, (data) => data && revert(data, patch, before));
      toast.show(t("calibration_error"));
    },
    // An earlier answer must not overwrite a tap that is still on its way.
    onSettled: () => { if (isLast()) void queryClient.invalidateQueries({ queryKey }); },
  });
}
